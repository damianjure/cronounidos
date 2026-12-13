/** What the screen knows about each person of a team for one meeting day. */
export type AssignFacts = {
  /** False when nobody has been asked about that day yet. */
  asked: boolean;
  canSaid: Set<string>;
  offered: Set<string>;
  cannot: Set<string>;
  unsure: Set<string>;
  /** Loaded an absence covering that day: assigning needs a reason. */
  away: Set<string>;
  /** Other posts the person already holds in this meeting. */
  otherRoles: Map<string, string[]>;
  /** ISO date of the last past meeting the person served in this team. */
  lastServed: Map<string, string>;
  /** Meetings each person served in this team in the 30 days before this one.
   *  Missing when the reading failed, so nobody is shown as «0 veces». */
  recent?: Map<string, number>;
};
export type AssignPerson = {
  id: string;
  name: string;
  detail: string;
  away: boolean;
};
export type AssignGroup = {
  title: "Pueden" | "Sin respuesta" | "No pueden" | "Equipo";
  people: AssignPerson[];
};

const shortDay = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
    .format(new Date(`${iso}T00:00:00Z`))
    .replace(".", "");

/** «Última vez» and the 30 day count, from the confirmed assignments before
 *  `day`. Rolling days, not the calendar month: a month would put everyone
 *  back at zero on the 1st. */
export function servedSummary(
  rows: { person_id: string; meetings: { id: string; date: string } }[],
  day: string,
) {
  const from = new Date(Date.parse(day) - 30 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  const lastServed = new Map<string, string>();
  const meetings = new Map<string, Set<string>>();
  for (const { person_id, meetings: meeting } of rows) {
    if (meeting.date > (lastServed.get(person_id) ?? ""))
      lastServed.set(person_id, meeting.date);
    if (meeting.date >= from)
      meetings.set(
        person_id,
        (meetings.get(person_id) ?? new Set()).add(meeting.id),
      );
  }
  const recent = new Map(
    [...meetings].map(([personId, ids]) => [personId, ids.size]),
  );
  return { lastServed, recent };
}

export const confirmLabel = (person: { name: string; away: boolean }) =>
  person.away ? "Asignar igual" : `Asignar a ${person.name.split(" ")[0]}`;

/** «dom 22» for an ISO day, the way the sheet names the meeting. */
export const meetingDayLabel = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", {
    weekday: "short",
    day: "numeric",
    timeZone: "UTC",
  })
    .format(new Date(`${iso}T00:00:00Z`))
    .replace(/[.,]/g, "");

/** Groups the team for the assignment sheet. Inside each group, who served
 *  less in the last 30 days goes first, then by name. */
export function assignList(
  people: { id: string; name: string }[],
  facts: AssignFacts,
): AssignGroup[] {
  const rank = (id: string) => {
    if (facts.away.has(id) || facts.cannot.has(id)) return 2;
    return facts.canSaid.has(id) || facts.offered.has(id) ? 0 : 1;
  };
  const row = ({ id, name }: { id: string; name: string }): AssignPerson => {
    const away = facts.away.has(id);
    const answer = away
      ? "Cargó una ausencia"
      : facts.offered.has(id)
        ? "Ofreció este día"
        : facts.canSaid.has(id)
          ? "Dijo que puede"
          : facts.cannot.has(id)
            ? "Dijo que no puede"
            : facts.unsure.has(id)
              ? "Dijo que aún no sabe"
              : "";
    const last = facts.lastServed.get(id);
    const roles = facts.otherRoles.get(id);
    return {
      id,
      name,
      away,
      detail: [
        answer,
        !away && last && `Última vez: ${shortDay(last)}`,
        !away &&
          facts.recent &&
          `${times(id)} ${times(id) === 1 ? "vez" : "veces"} este mes`,
        roles?.length && `Ya tiene ${roles.join(" y ")} en esta reunión`,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  };
  const times = (id: string) => facts.recent?.get(id) ?? 0;
  const sorted = [...people].sort(
    (a, b) =>
      rank(a.id) - rank(b.id) ||
      times(a.id) - times(b.id) ||
      a.name.localeCompare(b.name, "es"),
  );
  if (!facts.asked)
    return sorted.length ? [{ title: "Equipo", people: sorted.map(row) }] : [];
  return (["Pueden", "Sin respuesta", "No pueden"] as const)
    .map((title, index) => ({
      title,
      people: sorted.filter((p) => rank(p.id) === index).map(row),
    }))
    .filter((group) => group.people.length > 0);
}
