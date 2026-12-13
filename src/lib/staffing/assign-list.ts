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
  /** True when the team's answers for the day could be read. */
  answersRead?: boolean;
  /** True when the published date is the day that was asked about; missing
   *  when it is unknown, so nothing is promised. */
  sameDay?: boolean;
};
export type AssignPerson = {
  id: string;
  name: string;
  detail: string;
  away: boolean;
  /** Whether assigning leaves the post confirmed; missing when unknown. */
  confirms?: boolean;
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

/** What is known about one person of one team for the day. The group and the
 *  text of a row both come from this single decision, in this order. */
export type Availability =
  "away" | "cannot" | "can" | "offered" | "unsure" | "none";
export function availabilityOf(
  id: string,
  facts: Pick<
    AssignFacts,
    "away" | "cannot" | "canSaid" | "offered" | "unsure"
  >,
): Availability {
  if (facts.away.has(id)) return "away";
  if (facts.cannot.has(id)) return "cannot";
  if (facts.canSaid.has(id)) return "can";
  if (facts.offered.has(id)) return "offered";
  return facts.unsure.has(id) ? "unsure" : "none";
}
const shown: Record<Availability, { group: number; text: string }> = {
  away: { group: 2, text: "Cargó una ausencia" },
  cannot: { group: 2, text: "Dijo que no puede" },
  can: { group: 0, text: "Dijo que puede" },
  offered: { group: 0, text: "Ofreció este día" },
  unsure: { group: 1, text: "Dijo que aún no sabe" },
  none: { group: 1, text: "" },
};

/** The rule of `private.confirm_if_available`: only «puedo» in this team, with
 *  no absence, for the published date. */
function confirmsOnAssign(state: Availability, facts: AssignFacts) {
  if (state === "away") return false;
  if (!facts.answersRead) return undefined;
  return state === "can" ? facts.sameDay : false;
}

export const confirmHint = (person: { confirms?: boolean }) =>
  person.confirms === undefined
    ? null
    : person.confirms
      ? "Queda confirmado: ya dijo que puede."
      : "Le falta confirmar.";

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
  const rank = (id: string) => shown[availabilityOf(id, facts)].group;
  const row = ({ id, name }: { id: string; name: string }): AssignPerson => {
    const state = availabilityOf(id, facts);
    const away = state === "away";
    const answer = shown[state].text;
    const last = facts.lastServed.get(id);
    const roles = facts.otherRoles.get(id);
    return {
      id,
      name,
      away,
      confirms: confirmsOnAssign(state, facts),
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
