import Link from "next/link";
import { dateLabel, dateTimeLabel, unpaddedDay } from "@/lib/date-label";
import {
  PersonActions,
  ResponseForm,
} from "@/components/confirmations/response-forms";
import { answerLiveReplacement } from "@/lib/confirmation-actions";
import { argentinaDate } from "@/lib/schedule-list";
import { RequestCard } from "@/components/request-card";
import { dateChangeText, shortDayLabel } from "@/lib/home-emphasis";
import { ChipPill } from "@/components/status-pill";
import { answerChip, type Chip } from "@/lib/status-chip";
import { SubmitButton } from "@/components/submit-button";
import {
  MEETING_POST,
  eventLabel,
  isWaiting,
  leftWithTeam,
  ownConfirmationLabels,
  personStatus,
  splitRows,
  toldHistory,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import type { ConfirmMeeting, LiveProposal } from "@/lib/respuestas";

const DECLINE_NOTE =
  "Si no podés, tu puesto queda libre y Coordinación busca a otra persona.";
const UNSURE_NOTE = "Te recordamos 7 y 2 días antes.";

/**
 * «Cámara y video · Cámara 1»: the team and the post of the assignment. Who only
 * takes part in an activity («Mensaje») reads the activity itself.
 */
const hasPost = (row: ConfirmationRow) => !!(row.teamName || row.roleName);
const postLabel = (row: ConfirmationRow) =>
  hasPost(row)
    ? [row.teamName, row.roleName].filter(Boolean).join(" · ")
    : row.activity;
/** The header line reads the post before the team: «Guitarra · Música». */
const headerPost = (row: ConfirmationRow) =>
  hasPost(row)
    ? [row.roleName, row.teamName].filter((part) => part !== null)
    : [row.activity];

const LEFT_CHIP: Chip = {
  tone: "neutral",
  icon: "x",
  label: "Ya no estás en el equipo",
};
/** The viewer's own state, said to them. */
const ownChip = (status: ConfirmationRow["status"]) =>
  status === "unsure"
    ? { ...answerChip(status), label: "Dijiste «Aún no lo sé»" }
    : answerChip(status);

function RowHistory({ row }: { row: ConfirmationRow }) {
  return (
    <ol>
      {toldHistory(row).map((event, index) => (
        <li key={`${event.at}-${index}`}>
          {dateTimeLabel(event.at, "America/Argentina/Buenos_Aires")}
          {" · "}
          {event.status
            ? ownConfirmationLabels[event.status]
            : eventLabel(event.event, true)}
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
  meeting: ConfirmMeeting & {
    /** The viewer's published turn time, when it could be read. */
    time?: string;
    /** The day it was on before, while it waits for an answer again. */
    movedFrom?: { date: string; time: string | null } | null;
  };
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
  // One assignment: the card-level answer covers it. With several, each one
  // carries its own buttons under its name, so it is clear what is answered.
  // A past meeting (reached by a link) can no longer be answered: informative.
  const past = meeting.date < argentinaDate();
  // A post of a team they left is not theirs to answer.
  const answerable = past
    ? []
    : meeting.own.filter((row) => !leftWithTeam(row));
  const cardActions = answerable.length > 0 && !several;
  const hasHistory = meeting.own.some((row) => row.history.length > 0);
  const split = splitRows(meeting.own);
  // Only one form of the lead card is solid: the first one still waiting.
  const solidRow =
    answerable.find((row) => isWaiting(row.status)) ?? answerable[0];
  // One assignment reads in the header; several keep one heading each.
  const only = several ? null : meeting.own[0];
  const day = unpaddedDay(shortDayLabel(meeting.date).slice(-5));
  const helper = [
    status === "unsure" && !past && UNSURE_NOTE,
    note && answerable.length > 0 && DECLINE_NOTE,
  ]
    .filter(Boolean)
    .join(" ");
  const rowDetail = (row: ConfirmationRow) => (
    <>
      {(row.activity !== MEETING_POST || split) && hasPost(row) && (
        <p className="muted">{row.activity}</p>
      )}
      {row.note && (
        <p className="tarjeta-note">
          «{row.note}»
          <small className="muted">
            {row.noteBy
              ? `${row.noteBy}${row.noteBy === "Cuenta eliminada" ? "" : ", Responsable"}${noteDate(row.noteAt)}`
              : "Nota del Responsable"}
          </small>
        </p>
      )}
      {row.status === "unavailable" && row.declineReason && (
        <p className="muted">Motivo: {row.declineReason}</p>
      )}
    </>
  );
  return (
    <RequestCard
      id={`respuesta-${meeting.meetingId}`}
      className="bandeja-turn"
      label={`Asignaciones en ${meeting.title}`}
      date={meeting.date}
      title={meeting.title}
      detail={(only ? [meeting.time, ...headerPost(only)] : [meeting.time])
        .filter(Boolean)
        .join(" · ")}
    >
      {meeting.movedFrom && !past && (
        <p className="turn-state">{dateChangeText(meeting.movedFrom)}</p>
      )}
      {only ? (
        <>
          <p className="turn-state">
            <ChipPill
              chip={leftWithTeam(only) ? LEFT_CHIP : ownChip(only.status)}
            />
          </p>
          {rowDetail(only)}
        </>
      ) : (
        <ul className="member-list">
          {meeting.own.map((row) => (
            <li key={row.id}>
              <div className="request-row-head">
                <h4>{postLabel(row)}</h4>
                <ChipPill
                  chip={leftWithTeam(row) ? LEFT_CHIP : answerChip(row.status)}
                />
              </div>
              {rowDetail(row)}
              {answerable.includes(row) && (
                <ResponseForm
                  meetingId={meeting.meetingId}
                  personId={ownPersonId}
                  rows={[row]}
                  meeting={meeting}
                  volver="respuestas"
                  noticeId={noticeId}
                  compact
                  primary={lead && row === solidRow}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      {cardActions && (
        <PersonActions
          meetingId={meeting.meetingId}
          person={person}
          meeting={meeting}
          showAll={false}
          volver="respuestas"
          noticeId={noticeId}
          hideOverflow
          compact
          primary={lead}
        />
      )}
      {past && <p className="muted respuestas-note">Reunión pasada</p>}
      {helper && <p className="muted respuestas-note">{helper}</p>}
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

// « · 20 nov»: when the note was written, in the church's own time zone.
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
  return ` · ${day}`;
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
        href="/mi-servicio?tab=disponibilidad"
      >
        Vincular mi cuenta
      </Link>
    </section>
  );
}

/** «Te proponen un reemplazo ahora»: the live replacements asked of the viewer. */
export function ProposalsPanel({
  proposals,
  lead = true,
}: {
  proposals: LiveProposal[];
  /** False when another card already has the screen's solid button. */
  lead?: boolean;
}) {
  if (proposals.length === 0) return null;
  return (
    <section className="panel" aria-label="Reemplazos que te proponen">
      <h2>Te proponen un reemplazo ahora</h2>
      <ul className="member-list">
        {proposals.map((r, index) => (
          <li key={r.id}>
            <p>
              Reemplazar a {r.original_name} en {r.role_name} ({r.team_name}) ·{" "}
              {r.meeting_title}
            </p>
            <form action={answerLiveReplacement} className="editor-toolbar">
              <input type="hidden" name="request" value={r.id} />
              <input type="hidden" name="volver" value="respuestas" />
              <SubmitButton
                name="accept"
                value="yes"
                variant={lead && index === 0 ? "default" : "outline"}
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
  );
}
