import type { AgendaBlock } from "@/lib/agenda/model";
import type { StripBlock } from "@/lib/meeting-desk";
import type { ServiceTeam } from "@/lib/mi-servicio";
import { confirmationSnapshot } from "@/lib/confirmations/model";
import { isDbError } from "@/lib/db-errors";

const list = (names: string[]) =>
  names.length > 1
    ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`
    : (names[0] ?? "");

/** A refusal is «not theirs» (empty); anything else broken is null. */
export function readTurns(read: {
  data: unknown;
  error: { message: string; code?: string } | null;
}) {
  if (read.error) return isDbError(read.error, "forbidden") ? [] : null;
  const parsed = confirmationSnapshot.safeParse(read.data);
  return parsed.success ? parsed.data.assignments : null;
}

/** «Música · Guitarra y Voz», one part per team. */
export function deskFunctions(teams: ServiceTeam[]) {
  return teams
    .map(({ name, roles }) =>
      roles.length ? `${name} · ${list(roles.map((r) => r.name))}` : name,
    )
    .join(" — ");
}

const clock = (start: string, seconds: number) => {
  const [hours, minutes] = start.split(":").map(Number);
  const total = (hours * 60 + minutes + Math.round(seconds / 60)) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

/**
 * The person's part of one date: the activities of their own, or their team's
 * when the post hangs from the whole meeting. Only that part keeps its color.
 */
export function deskTurn(blocks: AgendaBlock[], ownTeams: string[]) {
  const timed = blocks.filter((b) => !b.header && b.durationSeconds > 0);
  let own = timed.filter((b) => b.relevance === "mine");
  if (!own.length)
    own = timed.filter((b) => b.teams.some((t) => ownTeams.includes(t.name)));
  const span = own.length ? own : timed;
  const first = span[0];
  const last = span.at(-1);
  const strip: StripBlock[] = timed.map((b) => {
    const mine = own.includes(b);
    return {
      name: b.name,
      seconds: b.durationSeconds,
      free: Boolean(b.free) && mine,
      teams: mine ? b.teams.map((t) => t.name) : [],
    };
  });
  return {
    strip,
    hours:
      first && last
        ? `${first.start} a ${clock(last.start, last.durationSeconds)}`
        : null,
  };
}

type Turn = {
  personId: string;
  personName: string;
  teamName: string | null;
  status?: string;
};

/** Who else serves in the reader's teams that date, from what they can read. */
export function companions(
  blocks: AgendaBlock[],
  turns: Turn[],
  ownTeams: string[],
  personId: string,
) {
  const found = new Map<string, string>();
  for (const block of blocks)
    for (const team of block.teams)
      if (ownTeams.includes(team.name))
        for (const person of team.people) found.set(person.id, person.name);
  for (const turn of turns)
    if (
      turn.teamName &&
      ownTeams.includes(turn.teamName) &&
      turn.status !== "unavailable" &&
      // What the database says when the reader may not see who it is.
      turn.personName !== "Persona asignada"
    )
      found.set(turn.personId, turn.personName);
  found.delete(personId);
  return [...found.values()];
}
