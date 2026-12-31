import type { MatrixRow } from "@/lib/staffing/coverage";
import type { AgendaBlock, AgendaSection } from "@/lib/agenda/model";

// «Reuniones» on a computer: the list at the left and the chosen meeting at the
// right. What the panel receives and how its programme band is drawn.

export type DeskBlock = {
  id: string;
  name: string;
  start: string;
  seconds: number;
  free: boolean;
  teams: string[];
  mine: boolean;
  people: string[];
  songs: Pick<AgendaSection, "title" | "text" | "links">[];
};
/** One activity of the thin strip under a meeting of the list. */
export type StripBlock = Pick<DeskBlock, "name" | "seconds" | "free" | "teams">;

export type DeskPost = {
  role: string;
  status: MatrixRow["status"];
  optional: boolean;
  /** Who holds it; null when nobody does or the reader may not know who. */
  person: string | null;
};
export type DeskPosts = {
  confirmed: number;
  total: number;
  teams: {
    name: string;
    confirmed: number;
    total: number;
    posts: DeskPost[];
  }[];
};
export type DeskMeeting = {
  title: string;
  date: string;
  end: string | null;
  /** Never published: its team does not see it yet. */
  draft: boolean;
  /** Published, with changes its team does not see yet. */
  changes: boolean;
  canEdit: boolean;
  /** The reader holds a post of the meeting itself, not of one activity. */
  whole: boolean;
  blocks: DeskBlock[];
  /** Null: not theirs to read, or the meeting is over. */
  posts: DeskPosts | "failed" | null;
  /** Required tasks past their day; null when they could not be read. */
  overdue: { title: string; team: string | null }[] | null;
};

/** Titles take no time and have no team, so they are not part of the band. */
export function deskBlocks(blocks: AgendaBlock[]): DeskBlock[] {
  return blocks
    .filter((b) => !b.header && b.durationSeconds > 0)
    .map((b) => ({
      id: b.id,
      name: b.name,
      start: b.start,
      seconds: b.durationSeconds,
      free: Boolean(b.free),
      teams: b.teams.map((team) => team.name),
      mine: b.relevance === "mine",
      people: [...new Set(b.people.map((person) => person.name))],
      songs:
        b.sections
          .find((section) => section.title === "Canciones")
          ?.items.map(({ title, text, links }) => ({ title, text, links })) ??
        [],
    }));
}

export type Missing = {
  roles: string[];
  people: string[];
  count: number;
};
/** What is left in the required posts: nobody, a «no puedo» or no answer yet. */
export function deskMissing(posts: DeskPosts) {
  const of = (match: (status: DeskPost["status"]) => boolean): Missing => {
    const roles: string[] = [];
    const people: string[] = [];
    let count = 0;
    for (const team of posts.teams) {
      const own = team.posts.filter((p) => !p.optional && match(p.status));
      roles.push(...own.map((post) => post.role));
      people.push(
        ...own.map((p) => (p.person ? `${p.person} (${p.role})` : p.role)),
      );
      count += own.length;
    }
    return { roles: [...new Set(roles)], people, count };
  };
  return {
    vacant: of((status) => status === null),
    cannot: of((status) => status === "unavailable"),
    waiting: of((status) => status === "pending" || status === "unsure"),
  };
}

/** Runs of consecutive activities the reader takes part in: one mark each. */
export function ownRuns(blocks: Pick<DeskBlock, "mine">[], whole = false) {
  if (whole) return blocks.length ? [{ from: 0, span: blocks.length }] : [];
  const runs: { from: number; span: number }[] = [];
  blocks.forEach((block, index) => {
    if (!block.mine) return;
    const last = runs.at(-1);
    if (last && last.from + last.span === index) last.span += 1;
    else runs.push({ from: index, span: 1 });
  });
  return runs;
}

// Narrower than this share of the programme, two times would run together.
const HOUR_ROOM = 0.11;
/** Which activities write their start time under the band. */
export function hourMarks(blocks: Pick<DeskBlock, "seconds">[]) {
  const total = blocks.reduce((sum, block) => sum + block.seconds, 0);
  const marks: number[] = [];
  let at = 0;
  let last = -Infinity;
  blocks.forEach((block, index) => {
    // The end time sits at the right edge and always shows.
    if (at - last >= HOUR_ROOM * total && total - at >= HOUR_ROOM * total) {
      marks.push(index);
      last = at;
    }
    at += block.seconds;
  });
  return marks;
}

const utc = (date: string) => new Date(`${date}T12:00:00Z`);
const iso = (date: Date) => date.toISOString().slice(0, 10);
/** The Monday of a date's week. */
function weekStart(date: string) {
  const day = utc(date);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return iso(day);
}
/** «Esta semana», «Del 4 al 10 de enero», «Del 28 de diciembre al 3 de enero». */
export function weekLabel(date: string, today: string) {
  const start = weekStart(date);
  if (start === weekStart(today)) return "Esta semana";
  const from = utc(start);
  const to = utc(start);
  to.setUTCDate(to.getUTCDate() + 6);
  const month = (value: Date) =>
    new Intl.DateTimeFormat("es-AR", { month: "long", timeZone: "UTC" }).format(
      value,
    );
  return from.getUTCMonth() === to.getUTCMonth()
    ? `Del ${from.getUTCDate()} al ${to.getUTCDate()} de ${month(to)}`
    : `Del ${from.getUTCDate()} de ${month(from)} al ${to.getUTCDate()} de ${month(to)}`;
}
