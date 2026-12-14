import { assignList, type AssignGroup, type AssignPerson } from "./assign-list";
import type { EditorBlock } from "@/lib/editor/model";
import { searchText } from "@/lib/editor/presentation";

/** What the meeting screen read about each team for one day, ready to show. */
export type PickerData = {
  day: string;
  /** The reading broke: the list still works and says so. */
  failed: boolean;
  teams: { id: string; unchecked: boolean; groups: AssignGroup[] }[];
};
type Person = { id: string; name: string };
export type ResponsibleGroup = {
  title: AssignGroup["title"] | "Personas" | "Otras personas";
  people: AssignPerson[];
};

const nothingKnown = (people: Person[], away: Set<string>) =>
  assignList(people, {
    asked: false,
    canSaid: new Set(),
    offered: new Set(),
    cannot: new Set(),
    unsure: new Set(),
    away,
    otherRoles: new Map(),
    lastServed: new Map(),
  }).flatMap((group) => group.people);

/** The list of the activity's «Responsables»: the picked team, or everyone.
 *  Searching covers the whole directory; who is outside the team goes apart. */
export function responsibleGroups({
  people,
  data,
  teamId,
  query,
  day,
  unavailable,
}: {
  people: Person[];
  data: PickerData | null;
  /** Empty for «Todos». */
  teamId: string;
  query: string;
  /** The date on screen: answers read for another date are not shown. */
  day: string;
  unavailable: Set<string>;
}): { groups: ResponsibleGroup[]; notice: string | null } {
  const team =
    data?.day === day ? data.teams.find((t) => t.id === teamId) : undefined;
  const wanted = searchText(query);
  const matches = (person: Person) => searchText(person.name).includes(wanted);
  let groups: ResponsibleGroup[] = team
    ? team.groups
    : [{ title: "Personas", people: nothingKnown(people, unavailable) }];
  if (wanted) {
    groups = groups.map((g) => ({ ...g, people: g.people.filter(matches) }));
    if (team) {
      const members = new Set(
        team.groups.flatMap((g) => g.people.map((p) => p.id)),
      );
      groups.push({
        title: "Otras personas",
        people: nothingKnown(
          people.filter((p) => !members.has(p.id) && matches(p)),
          unavailable,
        ),
      });
    }
  }
  const notice =
    data?.failed || team?.unchecked
      ? "No pudimos leer quién puede ese día."
      : teamId && !team
        ? "Se muestran todas las personas: no hay datos de este equipo."
        : null;
  return { groups: groups.filter((g) => g.people.length > 0), notice };
}

type Responsible = EditorBlock["responsibles"][number];

/** A tap adds the person, another one takes them out. `removed` gives back the
 *  saved rows on a re-tap, so their confirmation is not lost by a slip. */
export function toggleResponsible(
  list: Responsible[],
  personId: string,
  teamId: string,
  restore?: Responsible[],
): { responsibles: Responsible[]; removed?: Responsible[] } {
  const removed = list.filter((r) => r.personId === personId);
  if (removed.length)
    return {
      responsibles: list.filter((r) => r.personId !== personId),
      removed,
    };
  return {
    responsibles: [
      ...list,
      ...(restore ?? [
        {
          assignmentId: null,
          personId,
          teamId: teamId || null,
          roleId: null,
        },
      ]),
    ],
  };
}

/** «Invitado» and «Crear persona» only exist once something is typed. */
export function typedActions(query: string, canCreatePerson: boolean) {
  const typed = query.trim().length > 0;
  return { guest: typed, create: typed && canCreatePerson };
}
