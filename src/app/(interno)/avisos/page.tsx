import { NoticeInbox } from "@/components/notice-inbox";
import {
  noticeFilter,
  noticeLane,
  type NoticeLane,
} from "@/lib/notifications/lanes";
import { requireAccess } from "@/lib/auth";
import { confirmationLabels, isWaiting } from "@/lib/confirmations/model";
import { parseNoticeList, canRespond } from "@/lib/notifications/model";
const okMessages: Record<string, string> = {
  confirmed: "Confirmaste la asignación.",
  unavailable: "Listo, avisamos que no podés.",
  cambio: "Pedido enviado. Te avisamos cuando Coordinación lo resuelva.",
  aprobado: "Cambio aprobado. Ambas personas reciben su aviso.",
  rechazado: "Pedido rechazado. Quien lo pidió recibe un aviso.",
  cancelado: "Cancelaste el pedido de cambio.",
  leidos: "Marcaste todas las notificaciones como leídas.",
};
const errorMessages: Record<string, string> = {
  "lectura-parcial": "Respuesta guardada.",
  lectura:
    "No se pudieron marcar las notificaciones como leídas. Podés volver a intentar.",
  motivo: "El motivo puede tener hasta 300 caracteres.",
  datos: "No se pudo leer ese aviso.",
  vigente:
    "Esa asignación ya no está vigente. Revisá el aviso más reciente de esa reunión.",
  conflicto:
    "La asignación cambió mientras respondías. Revisá el estado actual en Confirmaciones.",
  guardar: "No se pudo guardar la respuesta. Intentá de nuevo.",
  "cambio-pendiente":
    "Ya hay un pedido de cambio esperando para esa asignación.",
  resuelto: "Ese pedido de cambio ya fue resuelto o la asignación cambió.",
  disponibilidad:
    "Esa persona no puede ese día. Elegí otra o anotá el motivo en Puestos.",
};
export const metadata = { title: "Notificaciones" };

export default async function Notices({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string; ver?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  const result = await access.client
    .from("assignment_notifications")
    .select("id,kind,assignment_id,meeting_id,payload_json,created_at,read_at")
    .order("created_at", { ascending: false })
    .limit(50);
  if (result.error)
    throw new Error("No se pudieron cargar tus notificaciones.");
  const notices = { data: parseNoticeList(result.data) };
  const answerable = [
    ...new Set(
      notices.data
        .filter((n) => n.assignment_id && canRespond(n.kind))
        .map((n) => n.assignment_id!),
    ),
  ];
  const statuses = answerable.length
    ? await access.client
        .from("assignments")
        .select("id,status,position_id,replaced_by_id")
        .in("id", answerable)
    : { data: [], error: null };
  if (statuses.error)
    throw new Error("No se pudieron cargar tus notificaciones.");
  const rows = statuses.data as {
    id: string;
    status: keyof typeof confirmationLabels;
    position_id: string | null;
    replaced_by_id: string | null;
  }[];
  const status = new Map(rows.map((row) => [row.id, row.status]));
  // Swaps apply to meeting positions only (Puestos) that nobody took over yet;
  // after «No puedo» a replacement can still be proposed.
  const swappable = rows.filter(
    (row) => row.position_id && !row.replaced_by_id,
  );
  const plannerAssignments = [
    ...new Set(
      notices.data
        .filter((n) => n.kind === "planner_swap_request" && n.assignment_id)
        .map((n) => n.assignment_id!),
    ),
  ];
  // A cancelled meeting no longer asks for anything: its old notices inform.
  const meetingIds = [
    ...new Set(
      notices.data.flatMap((n) => (n.meeting_id ? [n.meeting_id] : [])),
    ),
  ];
  const meetingRows = meetingIds.length
    ? await access.client
        .from("meetings")
        .select("id,status")
        .in("id", meetingIds)
    : { data: [], error: null };
  const cancelledMeetings = new Set(
    ((meetingRows.data ?? []) as { id: string; status: string }[])
      .filter((m) => m.status === "cancelled")
      .map((m) => m.id),
  );
  const [candidateLists, pendingSwaps] = await Promise.all([
    Promise.all(
      swappable.map(async (row) => {
        const found = await access.client.rpc("swap_candidates", {
          p_assignment: row.id,
        });
        return [
          row.id,
          (found.data ?? []) as { person_id: string; name: string }[],
        ] as const;
      }),
    ),
    swappable.length || plannerAssignments.length
      ? access.client
          .from("swap_requests")
          .select("assignment_id,requested_by")
          .eq("status", "pending")
          .in("assignment_id", [
            ...swappable.map((row) => row.id),
            ...plannerAssignments,
          ])
      : Promise.resolve({ data: [], error: null }),
  ]);
  const candidates = new Map(candidateLists);
  const pending = new Map(
    (
      (pendingSwaps.data ?? []) as {
        assignment_id: string;
        requested_by: string;
      }[]
    ).map((row) => [row.assignment_id, row.requested_by]),
  );
  const unread = notices.data.filter((n) => !n.read_at).length;
  const filter = noticeFilter(query.ver, unread);
  // Only the newest notice of an assignment offers an answer; that is decided
  // on the whole list, before the filter hides anything.
  const answered = new Set<string>();
  const items = notices.data.map((notice) => {
    const cancelled =
      !!notice.meeting_id && cancelledMeetings.has(notice.meeting_id);
    const current =
      notice.assignment_id && !cancelled
        ? status.get(notice.assignment_id)
        : undefined;
    const newest =
      !cancelled &&
      !!notice.assignment_id &&
      canRespond(notice.kind) &&
      !answered.has(notice.assignment_id);
    if (newest) answered.add(notice.assignment_id!);
    const lane: NoticeLane = noticeLane(
      notice.kind,
      !!notice.assignment_id && (!canRespond(notice.kind) || !!current),
      {
        newest,
        waiting: !!current && isWaiting(current),
        swapPending:
          !!notice.assignment_id && pending.has(notice.assignment_id),
        cancelled,
      },
    );
    return { notice, current, newest, lane, cancelled };
  });
  return (
    <NoticeInbox
      items={items}
      filter={filter}
      unread={unread}
      userId={access.user.id}
      candidates={candidates}
      pending={pending}
      ok={query.ok ? okMessages[query.ok] : undefined}
      error={query.error ? errorMessages[query.error] : undefined}
    />
  );
}
