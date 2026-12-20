import Link from "next/link";
import { dateLabel, dateTimeLabel } from "@/lib/date-label";
import {
  PersonActions,
  ResponseForm,
} from "@/components/confirmations/response-forms";
import { answerLiveReplacement } from "@/lib/confirmation-actions";
import { argentinaDate } from "@/lib/schedule-list";
import { RequestCard } from "@/components/request-card";
import { ChipPill } from "@/components/status-pill";
import { answerChip } from "@/lib/status-chip";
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
  meetingsByDay,
  type ConfirmMeeting,
  type LiveProposal,
} from "@/lib/respuestas";

const DECLINE_NOTE =
  "Si no podés, tu puesto queda libre y Coordinación busca a otra persona.";
const UNSURE_NOTE =
  "Te vamos a recordar 7 y 2 días antes de la reunión. Podés confirmar o avisar que no podés cuando quieras.";

/** «Cámara y video · Cámara 1»: the team and the post of the assignment. */
function postLabel(row: ConfirmationRow) {
  return (
    [row.teamName, row.roleName].filter(Boolean).join(" · ") ||
    "Sin equipo ni puesto"
  );
}

function RowHistory({ row }: { row: ConfirmationRow }) {
  return (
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
            event.reason &&
            ` · Motivo: ${event.reason}`}
        </li>
      ))}
    </ol>
  );
}

/** One meeting's card of the viewer's own posts, with its answer buttons. */
export function MeetingCard({
  meeting,
  ownPersonId,
  ownName,
  note,
  noticeId,
  lead = false,
}: {
  meeting: ConfirmMeeting;
  ownPersonId: string;
  ownName: string;
  note: boolean;
  noticeId?: string;
  /** The first pending card: the only one with a solid «Confirmar». */
  lead?: boolean;
}) {
  const status = personStatus(meeting.own);
  const person = { personId: ownPersonId, name: ownName, rows: meeting.own };
  const several = meeting.own.length > 1;
  // One assignment, or the meeting post of a split card: the card-level answer
  // covers it. Otherwise each post carries its own three buttons.
  // A past meeting (reached by a link) can no longer be answered: informative.
  const past = meeting.date < argentinaDate();
  const cardActions = !past && (!several || splitRows(meeting.own));
  const hasHistory = meeting.own.some((row) => row.history.length > 0);
  // Posts answered one by one: only the first form of the lead card is solid.
  const rowForms = meeting.own.filter(
    (row) => !(splitRows(meeting.own) && row.activity === MEETING_POST),
  );
  return (
    <RequestCard
      id={`respuesta-${meeting.meetingId}`}
      label={`Asignaciones en ${meeting.title}`}
      date={meeting.date}
      title={meeting.title}
      detail={dateLabel(meeting.date)}
      aside={
        several || status === "pending" ? null : (
          <ChipPill chip={answerChip(status)} />
        )
      }
    >
      <ul className="member-list">
        {meeting.own.map((row) => (
          <li key={row.id}>
            <div className="request-row-head">
              <h4>{postLabel(row)}</h4>
              {(several || status === "pending") && (
                <ChipPill chip={answerChip(row.status)} />
              )}
            </div>
            {row.activity !== MEETING_POST && (
              <p className="muted">{row.activity}</p>
            )}
            {row.note && (
              <p className="tarjeta-note">
                «{row.note}»{" "}
                <small>
                  {row.noteBy
                    ? `${row.noteBy}${row.noteBy === "Cuenta eliminada" ? "" : ", encargado"}${noteDate(row.noteAt)}`
                    : "Nota del encargado"}
                </small>
              </p>
            )}
            {row.status === "unavailable" && row.declineReason && (
              <p className="muted">Motivo: {row.declineReason}</p>
            )}
            {several &&
              !past &&
              !(splitRows(meeting.own) && row.activity === MEETING_POST) && (
                <ResponseForm
                  meetingId={meeting.meetingId}
                  personId={ownPersonId}
                  rows={[row]}
                  volver="respuestas"
                  noticeId={noticeId}
                  compact
                  primary={lead && !cardActions && row === rowForms[0]}
                />
              )}
          </li>
        ))}
      </ul>
      {cardActions && (
        <PersonActions
          meetingId={meeting.meetingId}
          person={person}
          showAll={false}
          volver="respuestas"
          noticeId={noticeId}
          hideOverflow
          compact
          primary={lead}
        />
      )}
      {past && <p className="muted respuestas-note">Reunión pasada</p>}
      {status === "unsure" && !past && (
        <p className="muted respuestas-note">{UNSURE_NOTE}</p>
      )}
      {note && !past && <p className="muted respuestas-note">{DECLINE_NOTE}</p>}
      {hasHistory && (
        <details className="request-history">
          <summary>Historial de respuestas</summary>
          {meeting.own.map((row) => (
            <div key={row.id}>
              {several && <h5>{postLabel(row)}</h5>}
              <RowHistory row={row} />
            </div>
          ))}
        </details>
      )}
    </RequestCard>
  );
}

// «, 20 nov»: when the note was written, in the church's own time zone.
function noteDate(at?: string | null) {
  if (!at) return "";
  const when = new Date(at);
  if (Number.isNaN(when.getTime())) return "";
  const day = when
    .toLocaleDateString("es-AR", {
      day: "numeric",
      month: "short",
      timeZone: "America/Argentina/Buenos_Aires",
    })
    .replace(".", "");
  return `, ${day}`;
}

/** The account has no person yet, so there are no posts to show. */
export function NotLinked() {
  return (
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
  );
}

/** «Te proponen un reemplazo ahora»: the live replacements asked of the viewer. */
export function ProposalsPanel({ proposals }: { proposals: LiveProposal[] }) {
  if (proposals.length === 0) return null;
  return (
    <section className="panel" aria-label="Reemplazos que te proponen">
      <h2>Te proponen un reemplazo ahora</h2>
      <ul className="member-list">
        {proposals.map((r) => (
          <li key={r.id}>
            <p>
              Reemplazar a {r.original_name} en {r.role_name} ({r.team_name}) ·{" "}
              {r.meeting_title}
            </p>
            <form action={answerLiveReplacement} className="editor-toolbar">
              <input type="hidden" name="request" value={r.id} />
              <input type="hidden" name="volver" value="respuestas" />
              <SubmitButton name="accept" value="yes" pendingText="Enviando…">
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
  );
}

export function ConfirmTab({
  meetings,
  proposals,
  ownPersonId,
  ownName,
  failed,
  asked = false,
  noticeId,
  noticeMeetingId,
}: {
  meetings: ConfirmMeeting[];
  proposals: LiveProposal[];
  ownPersonId: string | null;
  ownName: string;
  failed: boolean;
  noticeId?: string;
  noticeMeetingId?: string;
  /** Invitations or requests are shown above (or could not be read). */
  asked?: boolean;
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
      {!ownPersonId && <NotLinked />}
      <ProposalsPanel proposals={proposals} />
      {ownPersonId && nothing && !failed && !asked && (
        <section className="panel empty">
          <h2>Estás al día</h2>
          <p className="muted">Nada para responder.</p>
        </section>
      )}
      {meetingsByDay(pending).map((day) => (
        <div key={day.key} className="respuestas-day">
          <h3 className="notice-day">{day.label}</h3>
          {day.rows.map((meeting) => (
            <MeetingCard
              key={meeting.meetingId}
              meeting={meeting}
              ownPersonId={ownPersonId!}
              ownName={ownName}
              noticeId={
                meeting.meetingId === noticeMeetingId ? noticeId : undefined
              }
              note={meeting === pending[0]}
              lead={meeting === pending[0]}
            />
          ))}
        </div>
      ))}
      {manages && (
        <p>
          <Link
            className="button button-outline"
            href={`/cronograma/${manages.meetingId}/personas`}
          >
            Responder por otras personas
          </Link>
        </p>
      )}
      {answered.length > 0 && (
        <>
          <h2>Ya respondidas</h2>
          {meetingsByDay(answered).map((day) => (
            <div key={day.key} className="respuestas-day">
              <h3 className="notice-day">{day.label}</h3>
              {day.rows.map((meeting) => (
                <MeetingCard
                  key={meeting.meetingId}
                  meeting={meeting}
                  ownPersonId={ownPersonId!}
                  ownName={ownName}
                  noticeId={
                    meeting.meetingId === noticeMeetingId ? noticeId : undefined
                  }
                  note={false}
                />
              ))}
            </div>
          ))}
        </>
      )}
    </>
  );
}
