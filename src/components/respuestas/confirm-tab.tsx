import Link from "next/link";
import { dateLabel, dateTimeLabel } from "@/lib/date-label";
import {
  PersonActions,
  ResponseForm,
} from "@/components/confirmations/response-forms";
import { answerLiveReplacement } from "@/app/(interno)/confirmaciones/actions";
import { SubmitButton } from "@/components/submit-button";
import {
  MEETING_POST,
  ownConfirmationLabels,
  personStatus,
  splitRows,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import {
  isAnsweredCard,
  isPendingCard,
  type ConfirmMeeting,
  type LiveProposal,
} from "@/lib/respuestas";

const DECLINE_NOTE =
  "Si no podés, tu puesto queda libre y Programa busca a otra persona.";
const UNSURE_NOTE =
  "Te vamos a recordar 7 y 2 días antes de la reunión. Podés confirmar o avisar que no podés cuando quieras.";

/** «Cámara y video · Cámara 1»: the team and the post of the assignment. */
function postLabel(row: ConfirmationRow) {
  return (
    [row.teamName, row.roleName].filter(Boolean).join(" · ") ||
    "Sin equipo ni puesto"
  );
}

function MeetingCard({
  meeting,
  ownPersonId,
  ownName,
  note,
}: {
  meeting: ConfirmMeeting;
  ownPersonId: string;
  ownName: string;
  note: boolean;
}) {
  const status = personStatus(meeting.own);
  const person = { personId: ownPersonId, name: ownName, rows: meeting.own };
  return (
    <section
      id={`respuesta-${meeting.meetingId}`}
      className="panel person-card"
      aria-label={`Asignaciones en ${meeting.title}`}
    >
      <div className="person-head">
        <div>
          <h3>{meeting.title}</h3>
          <p className="muted">{dateLabel(meeting.date)}</p>
        </div>
        {status !== "pending" && (
          <span
            className="pill"
            data-tone={
              status === "unavailable"
                ? "alert"
                : status === "unsure"
                  ? "pending"
                  : "success"
            }
          >
            <span aria-hidden="true">
              {status === "unavailable" ? "!" : status === "unsure" ? "?" : "✓"}
            </span>{" "}
            {ownConfirmationLabels[status]}
          </span>
        )}
      </div>
      <ul className="member-list">
        {meeting.own.map((row) => (
          <li key={row.id}>
            <h4>{postLabel(row)}</h4>
            {row.activity !== MEETING_POST && (
              <p className="muted">{row.activity}</p>
            )}
            {/* One assignment: the card's own label already says it. */}
            {(meeting.own.length > 1 || status === "pending") && (
              <p>
                <strong>{ownConfirmationLabels[row.status]}</strong>
              </p>
            )}
            {row.note && (
              <p className="tarjeta-note">
                «{row.note}» <small>Nota del encargado</small>
              </p>
            )}
            {row.status === "unavailable" && (
              <p className="muted">
                Motivo: {row.declineReason ?? "Sin motivo"}
              </p>
            )}
            {meeting.own.length > 1 &&
              !(splitRows(meeting.own) && row.activity === MEETING_POST) && (
                <ResponseForm
                  meetingId={meeting.meetingId}
                  personId={ownPersonId}
                  rows={[row]}
                  volver="respuestas"
                  allowUnsure
                />
              )}
            <details>
              <summary>Historial de respuestas</summary>
              <ol>
                {row.history.map((event, index) => (
                  <li key={`${event.at}-${index}`}>
                    {dateTimeLabel(event.at, "America/Argentina/Buenos_Aires")}
                    {" · "}
                    {event.status
                      ? ownConfirmationLabels[event.status]
                      : event.event === "removed_from_published_plan"
                        ? "Ya no está en el programa"
                        : "Cambio registrado"}
                    {event.previousStatus &&
                      ` (antes: ${ownConfirmationLabels[event.previousStatus]})`}
                    {event.status === "unavailable" &&
                      ` · Motivo: ${event.reason ?? "Sin motivo"}`}
                  </li>
                ))}
              </ol>
            </details>
          </li>
        ))}
      </ul>
      <PersonActions
        meetingId={meeting.meetingId}
        person={person}
        showAll={false}
        volver="respuestas"
        hideOverflow
        allowUnsure
      />
      {status === "unsure" && (
        <p className="muted respuestas-note">{UNSURE_NOTE}</p>
      )}
      {note && <p className="muted respuestas-note">{DECLINE_NOTE}</p>}
    </section>
  );
}

export function ConfirmTab({
  meetings,
  proposals,
  ownPersonId,
  ownName,
  failed,
}: {
  meetings: ConfirmMeeting[];
  proposals: LiveProposal[];
  ownPersonId: string | null;
  ownName: string;
  failed: boolean;
}) {
  const pending = meetings.filter(isPendingCard);
  const answered = meetings.filter(isAnsweredCard);
  const manages = meetings.find((m) => m.managesOthers);
  const nothing = pending.length === 0 && proposals.length === 0;
  return (
    <>
      {failed && (
        <p role="alert" className="notice error">
          No pudimos cargar todas tus asignaciones. Volvé a intentar.
        </p>
      )}
      {!ownPersonId && (
        <section className="panel empty">
          <h2>Tu cuenta todavía no está vinculada a una persona</h2>
          <p className="muted">
            Sin ese vínculo no te podemos mostrar tus asignaciones.
          </p>
          <Link
            className="button button-outline"
            href="/respuestas?tab=disponibilidad"
          >
            Vincular mi cuenta
          </Link>
        </section>
      )}
      {proposals.length > 0 && (
        <section className="panel" aria-label="Reemplazos que te proponen">
          <h2>Te proponen un reemplazo ahora</h2>
          <ul className="member-list">
            {proposals.map((r) => (
              <li key={r.id}>
                <p>
                  Reemplazar a {r.original_name} en {r.role_name} ({r.team_name}
                  ) · {r.meeting_title}
                </p>
                <form action={answerLiveReplacement} className="editor-toolbar">
                  <input type="hidden" name="request" value={r.id} />
                  <input type="hidden" name="volver" value="respuestas" />
                  <SubmitButton
                    name="accept"
                    value="yes"
                    pendingText="Enviando…"
                  >
                    Acepto reemplazar
                  </SubmitButton>
                  <SubmitButton
                    variant="outline"
                    name="accept"
                    value="no"
                    pendingText="Enviando…"
                  >
                    No puedo
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ownPersonId && nothing && (
        <section className="panel empty">
          <h2>Estás al día</h2>
          <p className="muted">Nada para responder.</p>
        </section>
      )}
      {pending.map((meeting, index) => (
        <MeetingCard
          key={meeting.meetingId}
          meeting={meeting}
          ownPersonId={ownPersonId!}
          ownName={ownName}
          note={index === 0}
        />
      ))}
      {manages && (
        <p>
          <Link
            className="button button-outline"
            href={`/confirmaciones?meeting=${manages.meetingId}`}
          >
            Responder por otras personas
          </Link>
        </p>
      )}
      {answered.length > 0 && (
        <>
          <h2>Ya respondidas</h2>
          {answered.map((meeting) => (
            <MeetingCard
              key={meeting.meetingId}
              meeting={meeting}
              ownPersonId={ownPersonId!}
              ownName={ownName}
              note={false}
            />
          ))}
        </>
      )}
    </>
  );
}
