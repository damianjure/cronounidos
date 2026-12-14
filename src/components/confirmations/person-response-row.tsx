import Link from "next/link";
import { AssignmentNoteForm } from "@/components/confirmations/assignment-note-form";
import {
  PersonActions,
  ResponseForm,
  activitiesLabel,
  rolesLabel,
} from "@/components/confirmations/response-forms";
import { SavedNotice } from "@/components/confirmations/saved-notice";
import { dateTimeLabel } from "@/lib/date-label";
import {
  MEETING_POST,
  confirmationLabels,
  isWaiting,
  personStatus,
  splitRows,
  type groupByPerson,
} from "@/lib/confirmations/model";

type Person = ReturnType<typeof groupByPerson>[number];

/**
 * One row per person with what they were asked: name, post and state on the
 * closed row; the answer buttons, the notes and the history when it opens.
 * Shared by Personas › Respuestas and Confirmaciones, so both answer alike.
 * `volver` names where the answer returns; omitted keeps Confirmaciones.
 */
export function PersonResponseRow({
  meetingId,
  person,
  showAll,
  saved,
  open,
  volver,
  replace,
}: {
  meetingId: string;
  person: Person;
  showAll: boolean;
  saved: boolean;
  open: boolean;
  volver?: "personas";
  /** By assignment id; a declined row links to its replacement. */
  replace?: Record<string, string>;
}) {
  const status = personStatus(person.rows);
  return (
    <section
      id={`respuesta-${person.personId}`}
      className="panel person-card"
      aria-label={`Asignaciones de ${person.name}`}
    >
      <details className="team-accordion person-row" open={open}>
        <summary className="person-head">
          <div>
            <h3>{person.name}</h3>
            <p className="muted">
              {rolesLabel(person.rows)}, {activitiesLabel(person.rows.length)}
            </p>
          </div>
          <span
            className="pill"
            data-tone={
              isWaiting(status)
                ? "pending"
                : status === "unavailable"
                  ? "alert"
                  : "success"
            }
          >
            <span aria-hidden="true">
              {status === "pending"
                ? "◷"
                : status === "unsure"
                  ? "?"
                  : status === "unavailable"
                    ? "!"
                    : "✓"}
            </span>{" "}
            {confirmationLabels[status]}
          </span>
        </summary>
        {saved && <SavedNotice />}
        <PersonActions
          meetingId={meetingId}
          person={person}
          showAll={showAll}
          volver={volver}
        />
        <ul className="member-list">
          {person.rows.map((row) => (
            <li key={row.id}>
              <h4>{row.activity}</h4>
              <p>
                {row.teamName ?? "Sin equipo"}, {row.roleName ?? "Sin rol"},{" "}
                <strong>{confirmationLabels[row.status]}</strong>
              </p>
              {row.status === "unavailable" && row.declineReason && (
                <p className="muted">Motivo: {row.declineReason}</p>
              )}
              {row.status === "unavailable" && replace?.[row.id] && (
                <p>
                  <Link
                    className="button button-outline"
                    href={replace[row.id]}
                  >
                    Buscar reemplazo
                  </Link>
                </p>
              )}
              {row.note && (
                <p className="muted">Nota para la persona: {row.note}</p>
              )}
              {row.canEditNote && (
                <AssignmentNoteForm
                  meetingId={meetingId}
                  assignmentId={row.id}
                  note={row.note}
                  back={volver}
                />
              )}
              {person.rows.length > 1 &&
                !(splitRows(person.rows) && row.activity === MEETING_POST) && (
                  <ResponseForm
                    meetingId={meetingId}
                    personId={person.personId}
                    rows={[row]}
                    showAll={showAll}
                    volver={volver}
                  />
                )}
              <details>
                <summary>Historial de respuestas</summary>
                <ol>
                  {row.history.map((event, index) => (
                    <li key={`${event.at}-${index}`}>
                      {dateTimeLabel(
                        event.at,
                        "America/Argentina/Buenos_Aires",
                      )}
                      {" · "}
                      {event.status
                        ? confirmationLabels[event.status]
                        : event.event === "removed_from_published_plan"
                          ? "Ya no está en el programa"
                          : "Cambio registrado"}
                      {event.previousStatus &&
                        ` (antes: ${confirmationLabels[event.previousStatus]})`}
                      {event.status === "unavailable" &&
                        event.reason &&
                        ` · Motivo: ${event.reason}`}
                    </li>
                  ))}
                </ol>
              </details>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
