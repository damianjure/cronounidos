import { Avatar } from "@/components/avatar";
import { StatusPill } from "@/components/status-pill";
import { initials } from "@/lib/avatar";
import type { faceSummary } from "@/lib/cronograma-header";
import { answerChip, type AnswerStatus } from "@/lib/status-chip";

type Summary = NonNullable<ReturnType<typeof faceSummary>>;

// A card stays short: the first faces are the ones that still wait (the list
// comes sorted that way) and the chip carries the whole count.
const MAX_FACES = 6;
const LEGEND: AnswerStatus[] = ["confirmed", "pending", "unavailable"];

/**
 * The faces of a meeting card (stage 4.2): avatar with a dot in the color of
 * the answer, and «n/m» confirmed. The dot is never alone: each face says its
 * answer in hidden text, the chip has a number and an icon, and the key
 * (`CronogramaFacesKey`) names every color once above the list. Same classes
 * as the faces of the team block (`team-faces.tsx`).
 */
export function CronogramaFaces({ summary }: { summary: Summary }) {
  const shown = summary.people.slice(0, MAX_FACES);
  const hidden = summary.people.length - shown.length;
  return (
    <div className="team-faces crono-card-faces">
      <ul className="faces" aria-label="Quién sirve y cómo respondió">
        {shown.map((person) => {
          const chip = answerChip(person.status);
          return (
            <li key={person.personId} className="face">
              <Avatar initials={initials("", "", person.name)} size="sm" />
              <span
                className="face-dot"
                data-tone={chip.tone}
                aria-hidden="true"
              />
              <span className="visually-hidden">
                {person.name} · {chip.label}
              </span>
            </li>
          );
        })}
      </ul>
      {hidden > 0 && <span className="muted">+{hidden}</span>}
      <StatusPill
        tone={summary.confirmed === summary.total ? "ok" : "warn"}
        icon={summary.confirmed === summary.total ? "check" : "clock"}
      >
        {summary.confirmed}/{summary.total}
        <span className="visually-hidden"> confirmados</span>
      </StatusPill>
    </div>
  );
}

/** What each dot color means, once for the whole list. */
export function CronogramaFacesKey() {
  return (
    <ul className="faces-key" aria-label="Qué significa cada punto">
      {LEGEND.map((status) => {
        const chip = answerChip(status);
        return (
          <li key={status}>
            <span
              className="face-dot"
              data-tone={chip.tone}
              aria-hidden="true"
            />
            {chip.label}
          </li>
        );
      })}
    </ul>
  );
}
