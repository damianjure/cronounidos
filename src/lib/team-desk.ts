import { upcomingSundays } from "@/lib/availability/dates";
import type { DeskBlock } from "@/lib/meeting-desk";

// «Equipo» on a computer: the team's part of the programme and who can on the
// next dates.

const and = new Intl.ListFormat("es-AR", { type: "conjunction" });

/** The programme with a colour only where the team takes part. */
export function bandBlocks(blocks: DeskBlock[], team: string): DeskBlock[] {
  return blocks.map((block) => {
    const own = block.teams.includes(team);
    // `free` is what the band draws without a team's colour; «Vos» is Inicio's.
    return { ...block, teams: own ? [team] : [], free: !own, mine: false };
  });
}

/** «Tu equipo está en Alabanza, de 10:35 a 11:00.» */
export function teamSentence(
  blocks: DeskBlock[],
  team: string,
  end: string | null,
  member: boolean,
  /** As the screen calls it: Programa is «Coordinación» there. */
  shown = team,
) {
  const who = member ? "Tu equipo" : shown;
  const at = blocks.flatMap((b, i) => (b.teams.includes(team) ? [i] : []));
  if (!at.length) return `${who} no tiene actividades en este programa.`;
  const names = at.map((i) => blocks[i].name);
  // One stretch without gaps says its hours once.
  if (at.at(-1)! - at[0] === at.length - 1) {
    const from = blocks[at[0]].start;
    const to = blocks[at.at(-1)! + 1]?.start ?? end;
    return `${who} está en ${and.format(names)}, ${to ? `de ${from} a ${to}` : `desde las ${from}`}.`;
  }
  return `${who} está en ${and.format(at.map((i) => `${blocks[i].name} (${blocks[i].start})`))}.`;
}

/** The two dates after `after` that the table asks about. */
export function nextDates(known: string[], after: string) {
  const ahead = [...new Set(known.filter((d) => d > after))].sort();
  if (ahead.length) return ahead.slice(0, 2);
  return upcomingSundays(after, 3)
    .filter((d) => d > after)
    .slice(0, 2);
}

export type Cell = "yes" | "no" | "pending" | "none";
export type WhoCan = {
  dates: string[];
  people: {
    id: string;
    name: string;
    /** Times served in the last month; null when it could not be read. */
    times: number | null;
    cells: Cell[];
  }[];
};

export function whoCan({
  dates,
  people,
  answers,
  offered,
  absences,
  times,
}: {
  dates: string[];
  people: { person_id: string; name: string }[];
  answers: { person_id: string; date: string; answer: string }[];
  offered: { person_id: string; day: string }[];
  absences: { person_id: string; starts_on: string; ends_on: string }[];
  times: Map<string, number> | null;
}): WhoCan {
  const names = new Map(people.map((p) => [p.person_id, p.name]));
  const first = (name: string) => name.split(" ")[0];
  const firsts = [...names.values()].map(first);
  const cell = (id: string, date: string): Cell => {
    const away = absences.some(
      (a) => a.person_id === id && a.starts_on <= date && date <= a.ends_on,
    );
    if (away) return "no";
    const said = answers.find((a) => a.person_id === id && a.date === date);
    if (said?.answer === "can") return "yes";
    if (said?.answer === "cannot") return "no";
    if (offered.some((o) => o.person_id === id && o.day === date)) return "yes";
    return said ? "pending" : "none";
  };
  return {
    dates,
    people: [...names]
      .sort(([, a], [, b]) => a.localeCompare(b, "es"))
      .map(([id, name]) => ({
        id,
        name:
          firsts.indexOf(first(name)) === firsts.lastIndexOf(first(name))
            ? first(name)
            : name,
        times: times ? (times.get(id) ?? 0) : null,
        cells: dates.map((date) => cell(id, date)),
      })),
  };
}

/** Whoever was asked, answers before the still waiting; the rest apart. */
export function whoRows(people: WhoCan["people"]) {
  const rank = (cells: Cell[]) =>
    cells.some((c) => c === "yes" || c === "no")
      ? 0
      : cells.includes("pending")
        ? 1
        : 2;
  const sorted = [...people].sort((a, b) => rank(a.cells) - rank(b.cells));
  return {
    asked: sorted.filter((p) => rank(p.cells) < 2),
    unasked: sorted.filter((p) => rank(p.cells) === 2),
  };
}

/** Nothing for zero or unread: a column of zeroes says nothing. */
export function timesLabel(times: number | null) {
  return times ? `${times} ${times === 1 ? "vez" : "veces"} este mes` : null;
}

/** The activities where the team takes part go first; open with text. */
export function ownFirst<T extends { key: string; hasText: boolean }>(
  items: T[],
  blocks: DeskBlock[],
  team: string,
) {
  const own = new Set(
    blocks.filter((b) => b.teams.includes(team)).map((b) => b.id),
  );
  return [...items]
    .sort((a, b) => Number(own.has(b.key)) - Number(own.has(a.key)))
    .map((item) => ({ ...item, open: own.has(item.key) && item.hasText }));
}

/** The same rule as «Recordarles» on the availability page. */
export function remindable(
  asked: {
    person_id: string;
    date: string;
    answer: string;
    assigned: boolean;
    has_account: boolean;
  }[],
  changed: ReadonlySet<string>,
) {
  const waiting = asked.filter(
    (r) =>
      r.answer === "pending" &&
      !r.assigned &&
      r.has_account &&
      !changed.has(r.date),
  );
  return waiting.length
    ? {
        dates: [...new Set(waiting.map((r) => r.date))],
        count: new Set(waiting.map((r) => r.person_id)).size,
      }
    : null;
}
