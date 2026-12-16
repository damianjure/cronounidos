import { NoticeInbox } from "@/components/notice-inbox";
import {
  noticeFilter,
  noticeLane,
  type NoticeLane,
} from "@/lib/notifications/lanes";
import { requireAccess } from "@/lib/auth";
import { confirmationLabels, isWaiting } from "@/lib/confirmations/model";
import { parseNoticeList, canRespond } from "@/lib/notifications/model";
import { argentinaDate } from "@/lib/schedule-list";
import { MEMBER_SWAP_PROPOSALS } from "@/lib/member-swap-proposals";
const okMessages: Record<string, string> = {
  confirmed: "Confirmaste la asignación.",
  unavailable: "Listo, avisamos que no podés.",
  cambio: "Pedido enviado. Te avisamos cuando Coordinación lo resuelva.",
  aprobado: "Cambio aprobado. Ambas personas reciben su aviso.",
  rechazado: "Pedido rechazado. Quien lo pidió recibe un aviso.",
  cancelado: "Cancelaste el pedido de cambio.",
  leidos: "Marcaste todos los avisos como leídos.",
};
const errorMessages: Record<string, string> = {
  "lectura-parcial": "Respuesta guardada.",
  lectura:
    "No se pudieron marcar los avisos como leídos. Podés volver a intentar.",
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
export const metadata = { title: "Avisos" };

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
  if (result.error) throw new Error("No se pudieron cargar tus avisos.");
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
  if (statuses.error) throw new Error("No se pudieron cargar tus avisos.");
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
  // A cancelled, finished or past meeting no longer asks for anything: its old
  // notices only inform.
  const meetingIds = [
    ...new Set(
      notices.data.flatMap((n) => (n.meeting_id ? [n.meeting_id] : [])),
    ),
  ];
  const meetingRows = meetingIds.length
    ? await access.client
        .from("meetings")
        .select("id,status,date")
        .in("id", meetingIds)
    : { data: [], error: null };
  const today = argentinaDate();
  const meetings = (meetingRows.data ?? []) as {
    id: string;
    status: string;
    date: string;
  }[];
  const cancelledMeetings = new Set(
    meetings.filter((m) => m.status === "cancelled").map((m) => m.id),
  );
  const pastMeetings = new Set(
    meetings
      .filter((m) => m.status === "finished" || m.date < today)
      .map((m) => m.id),
  );
  const [candidateLists, pendingSwaps] = await Promise.all([
    // The member's proposal is off: no list to fill, so nothing to read.
    Promise.all(
      (MEMBER_SWAP_PROPOSALS ? swappable : []).map(async (row) => {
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
    const past =
      !cancelled && !!notice.meeting_id && pastMeetings.has(notice.meeting_id);
    const closed = cancelled || past;
    const current =
      notice.assignment_id && !closed
        ? status.get(notice.assignment_id)
        : undefined;
    const newest =
      !closed &&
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
        cancelled: closed,
      },
    );
    return { notice, current, newest, lane, cancelled, past };
  });
  return (
    <NoticeInbox
      items={items}
      filter={filter}
      unread={unread}
      userId={access.user.id}
      candidates={candidates}
      pending={pending}
      meetingsUnread={!!meetingRows.error}
      ok={query.ok ? okMessages[query.ok] : undefined}
      error={query.error ? errorMessages[query.error] : undefined}
    />
  );
}
