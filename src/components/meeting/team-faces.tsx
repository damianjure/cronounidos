import { Avatar } from "@/components/avatar";
import { StatusPill } from "@/components/status-pill";
import { initials } from "@/lib/avatar";
import { isWaiting } from "@/lib/confirmations/model";
import { answerChip, type AnswerStatus } from "@/lib/status-chip";

type Post = {
  assignment: {
    personId: string;
    personName: string;
    status: AnswerStatus;
  } | null;
};

// What a person with several posts shows: what still waits, then a refusal.
const RANK: Record<AnswerStatus, number> = {
  pending: 0,
  unsure: 1,
  unavailable: 2,
  confirmed: 3,
};
const LEGEND: AnswerStatus[] = ["confirmed", "pending", "unavailable"];

/**
 * The faces of a team in the meeting: one avatar (initials; the staffing read
 * carries no photo) per person with a dot in the color of their answer, the
 * count of who still has to answer and the key to the dots. The dot is never
 * alone: every face says its answer in text and the key names each color.
 */
export function TeamFaces({ positions }: { positions: Post[] }) {
  const people = new Map<string, { name: string; status: AnswerStatus }>();
  for (const { assignment } of positions) {
    if (!assignment) continue;
    const known = people.get(assignment.personId);
    if (!known || RANK[assignment.status] < RANK[known.status])
      people.set(assignment.personId, {
        name: assignment.personName,
        status: assignment.status,
      });
  }
  if (people.size === 0) return null;
  const waiting = [...people.values()].filter((person) =>
    isWaiting(person.status),
  ).length;
  return (
    <div className="team-faces">
      <ul className="faces" aria-label="Quién sirve y cómo respondió">
        {[...people].map(([personId, person]) => {
          const chip = answerChip(person.status);
          return (
            <li key={personId} className="face">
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
      {waiting > 0 && (
        <StatusPill tone="warn" icon="clock">
          {waiting} {waiting === 1 ? "pendiente" : "pendientes"}
        </StatusPill>
      )}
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
    </div>
  );
}
