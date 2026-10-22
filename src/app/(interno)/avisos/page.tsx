import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { NoticeCountSync } from "@/components/notice-bell";
import { dateTimeLabel } from "@/lib/date-label";
import { confirmationLabels } from "@/lib/confirmations/model";
import {
  assignmentNoticeList,
  canRespond,
  noticeText,
} from "@/lib/notifications/model";
import { markAllNoticesRead, respondFromNotice } from "./actions";
const zone = "America/Argentina/Buenos_Aires";
const okMessages: Record<string, string> = {
  confirmed: "Confirmaste la asignación.",
  unavailable:
    "Respondiste que no estás disponible. Quien planifica verá el puesto sin cubrir.",
};
const errorMessages: Record<string, string> = {
  datos: "No se pudo leer ese aviso.",
  vigente:
    "Esa asignación ya no está vigente. Revisá el aviso más reciente de esa reunión.",
  conflicto:
    "La asignación cambió mientras respondías. Revisá el estado actual en Confirmaciones.",
  guardar: "No se pudo guardar la respuesta. Intentá de nuevo.",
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
        .select("id,status")
        .in("id", answerable)
    : { data: [], error: null };
  if (statuses.error) throw new Error("No se pudieron cargar tus avisos.");
  const status = new Map(
    (
      statuses.data as { id: string; status: keyof typeof confirmationLabels }[]
    ).map((row) => [row.id, row.status]),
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
            Tus asignaciones y sus cambios en reuniones publicadas.
          </p>
        </div>
        {unread > 0 && (
          <form action={markAllNoticesRead}>
            <SubmitButton variant="outline" pendingText="Marcando…">
              Marcar todo como leído
            </SubmitButton>
          </form>
        )}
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
                {canRespond(notice.kind) && (
                  <Link href={`/cronograma/${notice.meeting_id}/ver`}>
                    Ver reunión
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
