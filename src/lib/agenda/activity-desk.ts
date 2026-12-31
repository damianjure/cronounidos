import { minutesLabel } from "@/lib/live/model";
import { peopleLabel, type AgendaBlock } from "./model";

// A meeting seen from inside, on a computer: the list of activities and the
// chosen one beside it.

export type Answer = {
  status: "pending" | "confirmed" | "unavailable" | "unsure";
  leftTeam?: boolean;
};
/** What the chosen activity adds to the programme, read only on a computer. */
export type ActivityExtras = {
  /** By activity, then by person. Null: not this reader's to see. */
  answers: Record<string, Record<string, Answer>> | "failed" | null;
  /** Keys of the meeting's songs by title, as this reader may read them. */
  keys: Record<string, string> | "failed";
};

/** `hidden`: activities the filter folds into one line, which cannot be chosen. */
export function chooseActivity(
  blocks: AgendaBlock[],
  asked: string | null,
  hidden?: ReadonlySet<string>,
) {
  const open = blocks.filter((b) => !b.header && !hidden?.has(b.id));
  return (
    open.find((b) => b.id === asked) ??
    open.find((b) => b.relevance === "mine") ??
    open.find((b) => b.relevance === "team") ??
    open[0]
  );
}

export function activityLine(block: AgendaBlock) {
  const who = [
    block.teams.map((t) => t.name).join(", "),
    block.people.length && `a cargo de ${peopleLabel(block.people)}`,
  ]
    .filter(Boolean)
    .join(", ");
  return [
    block.end ? `${block.start} a ${block.end}` : block.start,
    minutesLabel(block.durationSeconds),
    who,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function songWithKey(
  title: string,
  keys: Record<string, string>,
): { title: string; key?: string } {
  if (keys[title]) return { title, key: keys[title] };
  const bare = /^(.*) \([^()]+\)$/.exec(title)?.[1];
  return bare && keys[bare] ? { title: bare, key: keys[bare] } : { title };
}

export function answerChip({ status, leftTeam }: Answer) {
  if (status === "confirmed")
    return { tone: "ok", icon: "check", label: "Confirmó" } as const;
  if (status === "unavailable")
    return {
      tone: "bad",
      icon: "x",
      label: leftTeam ? "Dejó el equipo" : "No puede",
    } as const;
  return {
    tone: "warn",
    icon: "clock",
    label: status === "unsure" ? "Aún no sabe" : "Sin responder",
  } as const;
}

type Assigned = {
  id: string;
  personId: string;
  status: Answer["status"];
  leftTeam?: boolean;
};

/** Answers by activity and person; `links` says which activity each is for. */
export function answersByActivity(
  links: { blockKey: string; assignmentId: string }[],
  assigned: Assigned[],
) {
  const rows = new Map(assigned.map((row) => [row.id, row]));
  const answers: Record<string, Record<string, Answer>> = {};
  for (const { blockKey, assignmentId } of links) {
    const row = rows.get(assignmentId);
    if (row)
      (answers[blockKey] ??= {})[row.personId] = {
        status: row.status,
        ...(row.leftTeam && { leftTeam: true }),
      };
  }
  return answers;
}
