/**
 * What asking a formation would do on each chosen date: who already has a post
 * with the team that day never sees the question, so it is said before sending.
 */
type Member = { id: string; name: string; role: string };

export type FormationAsk = {
  /** By formation id, without whoever sends: they are never asked. */
  members: Record<string, Member[]>;
  /** Per date: the people who already have a post with this team. */
  placed: Record<string, string[]>;
  /** Per date: who already answered or is away, so nothing is asked of them. */
  settled: Record<string, string[]>;
};

const list = new Intl.ListFormat("es-AR", { type: "conjunction" });

/** The functions still to be filled that day: whoever has a post is left out. */
export function rolesToAsk(ask: FormationAsk, formation: string, date: string) {
  const placed = ask.placed[date] ?? [];
  return (ask.members[formation] ?? [])
    .filter((m) => !placed.includes(m.id))
    .map((m) => m.role);
}

/**
 * One line per date with someone placed. `blocked`: everybody has a post on
 * every chosen date, so there is nobody to ask.
 */
export function formationAskLines(
  ask: FormationAsk,
  formation: string,
  dates: string[],
) {
  const members = ask.members[formation] ?? [];
  const days = [...new Set(dates)].sort();
  const lines: string[] = [];
  let open = 0;
  for (const date of days) {
    const placed = members.filter((m) => ask.placed[date]?.includes(m.id));
    if (placed.length < members.length || members.length === 0) open++;
    if (placed.length === 0) continue;
    const many = placed.length > 1;
    const have = `${many ? "tienen" : "tiene"} puesto`;
    const names = list.format(placed.map((m) => m.name));
    const first =
      days.length === 1
        ? `Ya ${have} ese día: ${names}.`
        : `El ${date.slice(8, 10)}/${date.slice(5, 7)} ya ${have}: ${names}.`;
    const asked = members.filter(
      (m) => !placed.includes(m) && !ask.settled[date]?.includes(m.id),
    );
    lines.push(
      placed.length === members.length
        ? `${first} No hace falta ${many ? "preguntarles" : "preguntarle"}.`
        : asked.length > 0
          ? `${first} ${asked.length > 1 ? "Se les" : "Se le"} pregunta a ${list.format(asked.map((m) => m.name))}.`
          : first,
    );
  }
  return { lines, blocked: days.length > 0 && open === 0 };
}
