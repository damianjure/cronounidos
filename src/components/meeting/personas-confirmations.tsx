import Link from "next/link";
import { PersonResponseRow } from "@/components/confirmations/person-response-row";
import { SubmitButton } from "@/components/submit-button";
import {
  groupByPerson,
  needsResponse,
  summarize,
  type confirmationSnapshot,
} from "@/lib/confirmations/model";
import type { ReplacementProposal } from "@/lib/staffing/proposals";
import { answerLiveReplacement } from "@/lib/confirmation-actions";
import type { z } from "zod";

type Snapshot = z.infer<typeof confirmationSnapshot>;

/** Answers shown at once; the rest sit behind «Ver las N». */
const VISIBLE = 5;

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
  const listed = showAll
    ? everyone
    : everyone.filter(
        (person) =>
          needsResponse(person.rows) || person.personId === savedPerson,
      );
  // The person just saved goes first, so the saved notice is never hidden
  // behind «Ver las N».
  const people = [
    ...listed.filter((person) => person.personId === savedPerson),
    ...listed.filter((person) => person.personId !== savedPerson),
  ];
  const first = people[0];
  const row = (person: (typeof people)[number]) => (
    <PersonResponseRow
      key={person.personId}
      meetingId={snapshot.meetingId}
      person={person}
      showAll={showAll}
      saved={person.personId === savedPerson}
      open={person.personId === savedPerson || first === person}
      volver="personas"
    />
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
      {people.slice(0, VISIBLE).map(row)}
      {people.length > VISIBLE && (
        <details className="attention-more">
          <summary>Ver las {people.length}</summary>
          {people.slice(VISIBLE).map(row)}
        </details>
      )}
    </section>
  );
}
