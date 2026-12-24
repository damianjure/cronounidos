import { steppedAwayText } from "@/lib/staffing/model";
import { SUMMARY_ROWS } from "@/lib/list-cuts";
import { SubmitButton } from "@/components/submit-button";
import { StatusPill } from "@/components/status-pill";
import { answerLiveReplacement } from "@/lib/confirmation-actions";
import {
  placesLine,
  placesStatus,
  waitingPlaces,
  type Missing,
  type PersonPlaces,
} from "@/lib/staffing/people-places";
import type { ReplacementProposal } from "@/lib/staffing/proposals";
import { PlacePill } from "./person-sheet";
import { SheetButton } from "./sheet-host";

/** «Falta alguien»: places with nobody, or whose person cannot. */
export function MissingList({
  missing,
  assign,
}: {
  missing: Missing[];
  /** The sheet that solves it, when this person may do it. */
  assign: (place: Missing) => string | undefined;
}) {
  if (!missing.length) return null;
  return (
    <section aria-labelledby="falta-alguien">
      <h2 id="falta-alguien" className="reunion-kicker">
        Falta alguien <small>{missing.length}</small>
      </h2>
      <ul className="fold-list place-rows">
        {missing.map((place) => {
          const to = assign(place);
          const text = (
            <span className="place-text">
              <strong>{place.title}</strong>
              <small>
                {[
                  place.teamName,
                  place.personName
                    ? steppedAwayText(place.personName, place.leftTeam)
                    : "sin asignar",
                  place.takenBy && `${place.takenBy} reemplaza, falta publicar`,
                  place.critical && "crítico",
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </small>
            </span>
          );
          return (
            <li key={place.key}>
              {place.personId ? (
                <SheetButton
                  to={`persona:${place.personId}`}
                  className="place-open"
                >
                  {text}
                </SheetButton>
              ) : (
                text
              )}
              {to && (
                <SheetButton to={to} className="button button-outline">
                  {place.personId ? "Reemplazar" : "Asignar"}
                </SheetButton>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PersonRow({
  person,
  ask,
  state = false,
}: {
  person: PersonPlaces;
  ask?: string;
  /** Settled people say their answer; whoever waits is in the waiting list. */
  state?: boolean;
}) {
  return (
    <SheetButton to={`persona:${person.id}`} className="place-open">
      <span className="place-text">
        <strong>{person.name}</strong>
        <small>{[placesLine(person), ask].filter(Boolean).join(" · ")}</small>
      </span>
      {state ? (
        <PlacePill status={placesStatus(person)} />
      ) : (
        waitingPlaces(person).some((place) => place.critical) && (
          <StatusPill tone="bad" icon="alert">
            Crítico
          </StatusPill>
        )
      )}
    </SheetButton>
  );
}

/** «Falta que respondan»: each person once, whatever they do in the meeting. */
export function WaitingList({
  people,
  asking,
  showAll,
}: {
  people: PersonPlaces[];
  asking?: Map<string, string>;
  showAll: boolean;
}) {
  if (!people.length) return null;
  const row = (person: PersonPlaces) => {
    // Said only when every place of the person stands the same with «Preguntar».
    const asks = new Set(waitingPlaces(person).map((p) => asking?.get(p.id)));
    const ask = asks.size === 1 ? [...asks][0]?.toLocaleLowerCase("es") : "";
    return (
      <li key={person.id} id={`respuesta-${person.id}`}>
        <PersonRow person={person} ask={ask} />
      </li>
    );
  };
  return (
    <section aria-labelledby="personas-respuestas" id="respuestas">
      <h2 id="personas-respuestas" className="reunion-kicker">
        Falta que respondan{" "}
        <small>
          {people.length} {people.length === 1 ? "persona" : "personas"}
        </small>
      </h2>
      <div className="fold-list">
        <ul className="place-rows">{people.slice(0, SUMMARY_ROWS).map(row)}</ul>
        {people.length > SUMMARY_ROWS && (
          <details className="place-more" open={showAll}>
            <summary>Ver las {people.length}</summary>
            <ul className="place-rows">
              {people.slice(SUMMARY_ROWS).map(row)}
            </ul>
          </details>
        )}
      </div>
    </section>
  );
}

/** Whoever already answered everything, to change it or replace them. */
export function AnsweredPeople({ people }: { people: PersonPlaces[] }) {
  return (
    <ul className="place-rows">
      {people.map((person) => (
        <li key={person.id}>
          <PersonRow person={person} state />
        </li>
      ))}
    </ul>
  );
}

/** Replacements proposed to whoever is looking, during the meeting. */
export function ReplacementProposals({
  id,
  proposals,
}: {
  id: string;
  proposals: ReplacementProposal[];
}) {
  if (!proposals.length) return null;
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
              <input type="hidden" name="meetingId" value={id} />
              <input type="hidden" name="volver" value="personas" />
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
