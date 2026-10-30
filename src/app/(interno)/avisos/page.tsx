import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import Link from "next/link";
import { appPath } from "@/lib/app-path";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { NoticeCountSync } from "@/components/notice-bell";
import { dateTimeLabel } from "@/lib/date-label";
import { confirmationLabels } from "@/lib/confirmations/model";
import {
  assignmentNoticeList,
  canRespond,
  isPlannerNotice,
  noticeLink,
  noticeText,
} from "@/lib/notifications/model";
import {
  decideSwapFromNotice,
  markAllNoticesRead,
  requestSwapFromNotice,
  respondFromNotice,
} from "./actions";
const zone = "America/Argentina/Buenos_Aires";
const okMessages: Record<string, string> = {
  confirmed: "Confirmaste la asignación.",
  unavailable:
    "Respondiste que no estás disponible. Quien planifica verá el puesto sin cubrir.",
  cambio: "Pedido de cambio enviado. Planificación decide y te avisamos.",
  aprobado: "Cambio aprobado. Ambas personas reciben su aviso.",
  rechazado: "Pedido rechazado. Quien lo pidió recibe un aviso.",
};
const errorMessages: Record<string, string> = {
  "lectura-parcial": "Tu respuesta quedó guardada, pero no pudimos marcar el aviso como leído. No hace falta responder de nuevo.",
  lectura: "No se pudieron marcar los avisos como leídos. Podés volver a intentar.",
  motivo:
    "Contanos el motivo (mínimo 3 caracteres) para responder que no podés.",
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
    "La persona propuesta marcó que no está disponible ese día. Registrá el motivo desde Puestos antes de aprobar.",
};
export default async function Notices({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  const result = await access.client
    .from("assignment_notifications")
    .select("id,kind,assignment_id,meeting_id,payload_json,created_at,read_at")
    .order("created_at", { ascending: false })
    .limit(50);
  const notices = assignmentNoticeList.safeParse(result.data);
  if (result.error || !notices.success)
    throw new Error("No se pudieron cargar tus avisos.");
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
        .select("id,status,position_id")
        .in("id", answerable)
    : { data: [], error: null };
  if (statuses.error) throw new Error("No se pudieron cargar tus avisos.");
  const rows = statuses.data as {
    id: string;
    status: keyof typeof confirmationLabels;
    position_id: string | null;
  }[];
  const status = new Map(rows.map((row) => [row.id, row.status]));
  // Swaps apply to meeting positions only (Puestos), still offered to me.
  const swappable = rows.filter(
    (row) => row.position_id && row.status !== "unavailable",
  );
  const plannerAssignments = [
    ...new Set(
      notices.data
        .filter((n) => n.kind === "planner_swap_request" && n.assignment_id)
        .map((n) => n.assignment_id!),
    ),
  ];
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
  // Only the newest notice of an assignment offers an answer.
  const answered = new Set<string>();
  return (
    <>
      <NoticeCountSync count={unread} />
      <div className="page-heading">
        <div>
          <h1>Avisos</h1>
          <p className="muted">
            Tus asignaciones, sus cambios y, si planificás, las respuestas que
            necesitan atención.
          </p>
        </div>
        <div className="editor-toolbar">
          <a
            className="button button-outline"
            href={appPath("/api/calendario/mis-asignaciones")}
            download
          >
            Agregar a mi calendario
          </a>
          {unread > 0 && (
            <form action={markAllNoticesRead}>
              <SubmitButton variant="outline" pendingText="Marcando…">
                Marcar todo como leído
              </SubmitButton>
            </form>
          )}
        </div>
      </div>
      {query.ok && okMessages[query.ok] && (
        <p className="notice" role="status">
          {okMessages[query.ok]}
        </p>
      )}
      {query.error && errorMessages[query.error] && (
        <p className="notice error" role="alert">
          {errorMessages[query.error]}
        </p>
      )}
      {notices.data.length ? (
        <ol className="notice-list">
          {notices.data.map((notice) => {
            const text = noticeText(notice);
            const link = noticeLink(notice.kind, notice.meeting_id);
            const titleId = `aviso-${notice.id}`;
            const current = notice.assignment_id
              ? status.get(notice.assignment_id)
              : undefined;
            const newest =
              !!notice.assignment_id &&
              canRespond(notice.kind) &&
              !answered.has(notice.assignment_id);
            if (newest) answered.add(notice.assignment_id!);
            return (
              <li
                key={notice.id}
                className={`panel notice-item${notice.read_at ? "" : " unread"}`}
                aria-labelledby={titleId}
              >
                <h2 id={titleId}>
                  {!notice.read_at && (
                    <span className="visually-hidden">Sin leer: </span>
                  )}
                  {text.title}
                </h2>
                <p>{text.detail}</p>
                <p className="muted">
                  <time dateTime={notice.created_at}>
                    {dateTimeLabel(notice.created_at, zone)}
                  </time>
                </p>
                {newest && current === "pending" ? (
                  <form action={respondFromNotice} className="editor-toolbar">
                    <input type="hidden" name="noticeId" value={notice.id} />
                    <SubmitButton
                      name="status"
                      value="confirmed"
                      aria-describedby={titleId}
                    >
                      Confirmar
                    </SubmitButton>
                    <label>
                      Motivo si no podés (obligatorio para “No puedo”)
                      <input
                        type="text"
                        name="reason"
                        maxLength={300}
                        minLength={3}
                      />
                    </label>
                    <SubmitButton
                      name="status"
                      value="unavailable"
                      variant="outline"
                      aria-describedby={titleId}
                    >
                      No puedo
                    </SubmitButton>
                  </form>
                ) : newest && current ? (
                  <p>
                    Tu respuesta: <strong>{confirmationLabels[current]}</strong>
                    {" · "}
                    <Link href={`/confirmaciones?meeting=${notice.meeting_id}`}>
                      Cambiar en Confirmaciones
                    </Link>
                  </p>
                ) : null}
                {newest &&
                  notice.assignment_id &&
                  (pending.get(notice.assignment_id) === access.user.id ? (
                    <p className="muted">
                      Pediste un cambio: espera la decisión de planificación.
                    </p>
                  ) : (candidates.get(notice.assignment_id) ?? []).length ? (
                    <details>
                      <summary>Proponer reemplazo</summary>
                      <form
                        action={requestSwapFromNotice}
                        className="field-grid"
                      >
                        <RequiredLegend />
                        <input
                          type="hidden"
                          name="noticeId"
                          value={notice.id}
                        />
                        <label className="field">
                          <RequiredLabel>Persona del equipo</RequiredLabel>
                          <select name="personId" required defaultValue="">
                            <option value="" disabled>
                              Elegí a quién proponer
                            </option>
                            {candidates
                              .get(notice.assignment_id)!
                              .map((person) => (
                                <option
                                  key={person.person_id}
                                  value={person.person_id}
                                >
                                  {person.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label className="field">
                          Motivo (opcional)
                          <input name="note" maxLength={300} />
                        </label>
                        <div>
                          <SubmitButton aria-describedby={titleId}>
                            Enviar pedido de cambio
                          </SubmitButton>
                        </div>
                      </form>
                    </details>
                  ) : null)}
                {notice.kind === "planner_swap_request" &&
                  notice.assignment_id &&
                  (pending.has(notice.assignment_id) ? (
                    <form
                      action={decideSwapFromNotice}
                      className="editor-toolbar"
                    >
                      <input type="hidden" name="noticeId" value={notice.id} />
                      <SubmitButton
                        name="decision"
                        value="approve"
                        aria-describedby={titleId}
                      >
                        Aprobar cambio
                      </SubmitButton>
                      <SubmitButton
                        name="decision"
                        value="reject"
                        variant="outline"
                        aria-describedby={titleId}
                      >
                        Rechazar
                      </SubmitButton>
                    </form>
                  ) : (
                    <p className="muted">Este pedido ya fue resuelto.</p>
                  ))}
                {canRespond(notice.kind) && (
                  <Link href={`/cronograma/${notice.meeting_id}/ver`}>
                    Ver reunión
                  </Link>
                )}
                {link && <Link href={link.href}>{link.label}</Link>}
                {isPlannerNotice(notice.kind) && (
                  <Link href={`/cronograma/${notice.meeting_id}/puestos`}>
                    Gestionar puestos
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      ) : (
        <section className="panel empty">
          <h2>Todavía no tenés avisos</h2>
          <p className="muted">
            Cuando te asignen en una reunión publicada, o cambie algo de tus
            asignaciones, te avisamos acá.
          </p>
        </section>
      )}
    </>
  );
}
