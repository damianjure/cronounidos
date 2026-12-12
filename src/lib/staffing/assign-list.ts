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

/** Groups the team for the assignment sheet, keeping the order received. */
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
        roles?.length && `Ya tiene ${roles.join(" y ")} en esta reunión`,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  };
  const sorted = [...people].sort((a, b) => rank(a.id) - rank(b.id));
  if (!facts.asked)
    return sorted.length ? [{ title: "Equipo", people: sorted.map(row) }] : [];
  return (["Pueden", "Sin respuesta", "No pueden"] as const)
    .map((title, index) => ({
      title,
      people: sorted.filter((p) => rank(p.id) === index).map(row),
    }))
    .filter((group) => group.people.length > 0);
}
