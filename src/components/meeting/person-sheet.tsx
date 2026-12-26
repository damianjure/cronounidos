import { AnswerButton } from "@/components/confirmations/answer-button";
import {
  answerDetail,
  type AnsweredMeeting,
} from "@/components/confirmations/answer-detail";
import { AssignmentNoteForm } from "@/components/confirmations/assignment-note-form";
import { SubmitButton } from "@/components/submit-button";
import { respondAssignments } from "@/lib/confirmation-actions";
import {
  confirmationLabels,
  eventLabel,
  expectedRows,
  isWaiting,
  postNames,
  toldHistory,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { dateTimeLabel } from "@/lib/date-label";
import {
  waitingPlaces,
  type PersonPlaces,
  type Place,
} from "@/lib/staffing/people-places";
import { SheetButton } from "./sheet-host";

const TONE = {
  confirmed: "ok",
  pending: "warn",
  unsure: "warn",
  unavailable: "bad",
} as const;

/** The state of one place; the color always comes with its words. */
export function PlacePill({
  status,
  ask,
  leftTeam,
}: {
  status: Place["status"];
  leftTeam?: boolean;
  /** «Sin preguntar», «Esperando respuesta»… while it waits. */
  ask?: string;
}) {
  return (
    <span className="st" data-tone={TONE[status]}>
      {status === "confirmed" && <span aria-hidden="true">✓ </span>}
      {leftTeam
        ? "Dejó el equipo"
        : isWaiting(status) && ask
          ? ask
          : confirmationLabels[status]}
    </span>
  );
}

function Answer({
  meetingId,
  person,
  rows,
  children,
}: {
  meetingId: string;
  person: PersonPlaces;
  rows: ConfirmationRow[];
  children: React.ReactNode;
}) {
  return (
    <form action={respondAssignments}>
      <input type="hidden" name="volver" value="personas" />
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="personId" value={person.id} />
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(expectedRows(rows))}
      />
      {children}
    </form>
  );
}

function History({ row }: { row: ConfirmationRow }) {
  return (
    <details>
      <summary>Historial de respuestas</summary>
      <ol>
        {toldHistory(row).map((event, index) => (
          <li key={`${event.at}-${index}`}>
            {dateTimeLabel(event.at, "America/Argentina/Buenos_Aires")}
            {" · "}
            {event.status
              ? confirmationLabels[event.status]
              : eventLabel(event.event)}
            {event.previousStatus &&
              ` (antes: ${confirmationLabels[event.previousStatus]})`}
            {event.status === "unavailable" &&
              event.reason &&
              ` · Motivo: ${event.reason}`}
          </li>
        ))}
      </ol>
    </details>
  );
}

/**
 * Everything one person does in the meeting, each place with its own state and
 * its own answer: a confirmed post never hides a pending activity.
 */
export function PersonSheet({
  meetingId,
  person,
  closed,
  asking,
  canReplace,
  release,
  meeting,
}: {
  /** Named in the confirmation dialog, when the caller has it. */
  meeting?: AnsweredMeeting;
  meetingId: string;
  person: PersonPlaces;
  closed: boolean;
  asking?: Map<string, string>;
  canReplace: (place: Place) => string | undefined;
  /** «Quitar del puesto», for who may staff that post. */
  release?: (place: Place) => React.ReactNode;
}) {
  const bulk = waitingPlaces(person).flatMap((place) =>
    place.row ? [place.row] : [],
  );
  return (
    <div className="person-sheet">
      {bulk.length > 1 && (
        <Answer meetingId={meetingId} person={person} rows={bulk}>
          <AnswerButton
            status="confirmed"
            who={person.name}
            detail={answerDetail(meeting, postNames(bulk))}
          >
            Confirmar los {bulk.length} pendientes
          </AnswerButton>
        </Answer>
      )}
      <ul className="place-list">
        {person.places.map((place) => {
          const { row } = place;
          const waiting = isWaiting(place.status);
          const replace = canReplace(place);
          const canNote = !closed && (row ? row.canEditNote : true);
          const detail = row && answerDetail(meeting, postNames([row]));
          const confirm = row && (
            <Answer meetingId={meetingId} person={person} rows={[row]}>
              <AnswerButton
                status="confirmed"
                detail={detail}
                who={person.name}
                variant={waiting && bulk.length === 1 ? "default" : "outline"}
              >
                Confirmar
              </AnswerButton>
            </Answer>
          );
          const refuse = row && (
            <Answer meetingId={meetingId} person={person} rows={[row]}>
              <AnswerButton
                status="unavailable"
                detail={detail}
                who={person.name}
                variant="outline"
              >
                No puede
              </AnswerButton>
            </Answer>
          );
          const change = !waiting && row && (
            <div className="place-actions">
              {place.status === "confirmed" ? refuse : confirm}
              <Answer meetingId={meetingId} person={person} rows={[row]}>
                <SubmitButton name="status" value="pending" variant="outline">
                  Volver a pendiente
                </SubmitButton>
              </Answer>
            </div>
          );
          const position = place.post?.position;
          const adjust = !closed && position && place.post?.team.configure && (
            <SheetButton to={adjustKey(position)} className="sheet-row">
              Ajustar puesto
            </SheetButton>
          );
          const takeOff = release?.(place);
          const past = position && position.history.length > 0 && (
            <SheetButton to={`historial:${position.id}`} className="sheet-row">
              Historial de personas
            </SheetButton>
          );
          const answers = row && row.history.length > 0 && (
            <History row={row} />
          );
          return (
            <li key={place.id}>
              <div className="place-head">
                <div>
                  <h3>{place.title}</h3>
                  <p className="muted">
                    {place.kind === "post"
                      ? "Puesto de la reunión"
                      : place.title === place.roleName
                        ? "Actividad del programa"
                        : `Actividad del programa · ${place.roleName}`}
                    {place.critical && " · Crítico"}
                  </p>
                </div>
                <PlacePill
                  status={place.status}
                  ask={asking?.get(place.id)}
                  leftTeam={place.leftTeam}
                />
              </div>
              {place.status === "unavailable" && row?.declineReason && (
                <p className="muted">Motivo: {row.declineReason}</p>
              )}
              {place.takenBy && (
                <p className="muted">
                  {place.takenBy} reemplaza a {person.name} en el borrador. Vale
                  cuando Coordinación publique los cambios.
                </p>
              )}
              {!!place.block?.replaces?.length && (
                <p className="muted">
                  Reemplaza a{" "}
                  {place.block.replaces.map((old) => old.personName).join(", ")}{" "}
                  cuando Coordinación publique los cambios.
                </p>
              )}
              {place.note && (
                <p className="muted">Nota para la persona: {place.note}</p>
              )}
              {waiting && row && (
                <div className="place-actions">
                  {confirm}
                  {refuse}
                </div>
              )}
              {replace && (
                <SheetButton to={replace} className="button button-outline">
                  Reemplazar
                </SheetButton>
              )}
              {replace && place.kind === "activity" && (
                <p className="muted">
                  El reemplazo de una actividad queda en borrador hasta
                  publicar.
                </p>
              )}
              {canNote && (
                <AssignmentNoteForm
                  meetingId={meetingId}
                  assignmentId={place.id}
                  note={place.note}
                  back="personas"
                />
              )}
              {(change || adjust || takeOff || past || answers) && (
                <details>
                  <summary>Más opciones</summary>
                  {change}
                  {adjust}
                  {takeOff}
                  {past}
                  {answers}
                </details>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// The key carries what the form changes: once saved, the old key is gone and
// its sheet closes.
export const assignKey = (post: {
  id: string;
  assignment: { id: string } | null;
}) => `asignar:${post.id}:${post.assignment?.id ?? ""}`;
export const adjustKey = (post: { id: string; priority: string }) =>
  `ajustar:${post.id}:${post.priority}`;
