import Link from "next/link";
import { AssignmentNoteForm } from "@/components/confirmations/assignment-note-form";
import {
  PersonActions,
  ResponseForm,
  activitiesLabel,
  rolesLabel,
} from "@/components/confirmations/response-forms";
import { SavedNotice } from "@/components/confirmations/saved-notice";
import { SubmitButton } from "@/components/submit-button";
import { dateTimeLabel } from "@/lib/date-label";
import {
  MEETING_POST,
  confirmationLabels,
  groupByPerson,
  isWaiting,
  needsResponse,
  personStatus,
  splitRows,
  summarize,
  type confirmationSnapshot,
} from "@/lib/confirmations/model";
import type { ReplacementProposal } from "@/lib/staffing/proposals";
import { answerLiveReplacement } from "@/app/(interno)/confirmaciones/actions";
import type { z } from "zod";

type Snapshot = z.infer<typeof confirmationSnapshot>;

/**
 * «Respuestas»: who answered for each person of the meeting, for whoever
 * answers on behalf of others (it needs no permission to assign). Answers,
 * notes and the proposals of replacements return to «Personas».
 */
export function PersonasConfirmations({
  id,
  snapshot,
  proposals,
  showAll,
  savedPerson,
  hrefs,
}: {
  id: string;
  snapshot: Snapshot;
  proposals: ReplacementProposal[];
  showAll: boolean;
  savedPerson?: string;
  hrefs: { pending: string; all: string };
}) {
  const totals = summarize(snapshot.assignments);
  const everyone = groupByPerson(snapshot.assignments);
  const people = showAll
    ? everyone
    : everyone.filter(
        (person) =>
          needsResponse(person.rows) || person.personId === savedPerson,
      );
  return (
    <section aria-labelledby="personas-respuestas" id="respuestas">
      <h2 id="personas-respuestas" className="reunion-kicker">
        Respuestas
      </h2>
      {proposals.length > 0 && (
        <section className="panel" aria-label="Reemplazos que te proponen">
          <h3>Te proponen un reemplazo ahora</h3>
          <ul className="member-list">
            {proposals.map((r) => (
              <li key={r.id}>
                <p>
                  Reemplazar a {r.original_name} en {r.role_name} ({r.team_name}
                  ) · {r.meeting_title}
                </p>
                <form action={answerLiveReplacement} className="editor-toolbar">
                  <input type="hidden" name="request" value={r.id} />
                  <input type="hidden" name="meetingId" value={id} />
                  <input type="hidden" name="volver" value="personas" />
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
      <details>
        <summary>¿Qué pasa si digo que no puedo?</summary>
        <p className="muted">
          Tu puesto queda libre y Coordinación busca a otra persona.
        </p>
      </details>
      {totals.total > 0 && (
        <div className="confirmation-summary">
          <p>
            {totals.confirmed} de {totals.total} confirmados — {totals.pending}{" "}
            {totals.pending === 1 ? "pendiente" : "pendientes"}
            {totals.unsure > 0 &&
              ` (${totals.unsure} ${totals.unsure === 1 ? "aún no sabe" : "aún no saben"})`}
            {totals.unavailable > 0 &&
              `, ${totals.unavailable} ${totals.unavailable === 1 ? "no puede" : "no pueden"}`}
          </p>
          <nav className="schedule-periods" aria-label="Filtrar por respuesta">
            <Link
              className="button button-outline"
              aria-current={showAll ? undefined : "page"}
              href={hrefs.pending}
            >
              Pendientes
            </Link>
            <Link
              className="button button-outline"
              aria-current={showAll ? "page" : undefined}
              href={hrefs.all}
            >
              Todos
            </Link>
          </nav>
        </div>
      )}
      {people.length === 0 && totals.total > 0 && (
        <section className="panel empty">
          <h3>Todo confirmado. No queda nadie por responder.</h3>
          <Link className="button button-outline" href={hrefs.all}>
            Ver todos
          </Link>
        </section>
      )}
      {people.map((person) => {
        const status = personStatus(person.rows);
        return (
          <section
            key={person.personId}
            id={`respuesta-${person.personId}`}
            className="panel person-card"
            aria-label={`Asignaciones de ${person.name}`}
          >
            {person.personId === savedPerson && <SavedNotice />}
            <div className="person-head">
              <div>
                <h3>{person.name}</h3>
                <p className="muted">
                  {rolesLabel(person.rows)},{" "}
                  {activitiesLabel(person.rows.length)}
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
            </div>
            <PersonActions
              meetingId={snapshot.meetingId}
              person={person}
              showAll={showAll}
              volver="personas"
            />
            <ul className="member-list">
              {person.rows.map((row) => (
                <li key={row.id}>
                  <h4>{row.activity}</h4>
                  <p>
                    {row.teamName ?? "Sin equipo"}, {row.roleName ?? "Sin rol"},{" "}
                    <strong>{confirmationLabels[row.status]}</strong>
                  </p>
                  {row.status === "unavailable" && (
                    <p className="muted">
                      Motivo: {row.declineReason ?? "Sin motivo"}
                    </p>
                  )}
                  {row.note && (
                    <p className="muted">Nota para la persona: {row.note}</p>
                  )}
                  {row.canEditNote && (
                    <AssignmentNoteForm
                      meetingId={snapshot.meetingId}
                      assignmentId={row.id}
                      note={row.note}
                      back="personas"
                    />
                  )}
                  {person.rows.length > 1 &&
                    !(
                      splitRows(person.rows) && row.activity === MEETING_POST
                    ) && (
                      <ResponseForm
                        meetingId={snapshot.meetingId}
                        personId={person.personId}
                        rows={[row]}
                        showAll={showAll}
                        volver="personas"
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
                            ` · Motivo: ${event.reason ?? "Sin motivo"}`}
                        </li>
                      ))}
                    </ol>
                  </details>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </section>
  );
}
