import {
  MEETING_POST,
  isWaiting,
  leftWithTeam,
  personStatus,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import type { PositionsBoard } from "./board";

type Team = PositionsBoard["view"]["teams"][number];
export type Post = Team["positions"][number];

/** One thing a person does in the meeting: a team post or an activity. */
export type Place = {
  /** Assignment id. */
  id: string;
  kind: "post" | "activity";
  title: string;
  roleName: string;
  teamName: string | null;
  status: ConfirmationRow["status"];
  /** Taken out of the team: the place is open, nobody said «no puede». */
  leftTeam?: boolean;
  critical: boolean;
  note: string | null;
  /** Set when this person may answer for them. */
  row?: ConfirmationRow;
  /** Set when this person sees the staffing: what «Reemplazar» works on. */
  post?: { team: Team; position: Post };
  block?: PositionsBoard["blockPeople"][number];
  /** Who replaces them in the draft; it counts once published. */
  takenBy?: string;
};
export type PersonPlaces = { id: string; name: string; places: Place[] };

/** «Voz #2» only when the team has more than one post with that role. */
export const postLabel = (team: Team, post: Post) =>
  team.positions.filter((p) => p.role === post.role).length > 1
    ? `${post.role} #${post.index}`
    : post.role;

/**
 * Everybody of the meeting once, with every place they hold and the state of
 * each. The staffing board and the answers name the same assignments, and each
 * is visible under its own permission: whichever was read fills the list.
 */
export function peoplePlaces(
  board: Pick<PositionsBoard, "view" | "blockPeople"> | null,
  answers: ConfirmationRow[],
): PersonPlaces[] {
  const people = new Map<string, PersonPlaces>();
  const seen = new Set<string>();
  const add = (personId: string, name: string, place: Place) => {
    if (seen.has(place.id)) return;
    seen.add(place.id);
    const person = people.get(personId) ?? { id: personId, name, places: [] };
    person.places.push(place);
    people.set(personId, person);
  };
  const rows = new Map(answers.map((row) => [row.id, row]));
  for (const team of board?.view.teams ?? [])
    for (const position of team.positions) {
      const a = position.assignment;
      if (!a) continue;
      add(a.personId, a.personName, {
        id: a.id,
        kind: "post",
        title: postLabel(team, position),
        roleName: position.role,
        teamName: team.name,
        status: a.status,
        leftTeam: a.leftTeam,
        critical: position.priority === "critical",
        note: a.note ?? null,
        row: rows.get(a.id),
        post: { team, position },
      });
    }
  const teamNames = new Map(board?.view.teams.map((t) => [t.id, t.name]));
  for (const block of board?.blockPeople ?? []) {
    const row = rows.get(block.id);
    add(block.personId, block.personName, {
      id: block.id,
      kind: "activity",
      title: row?.activity ?? block.roleName,
      roleName: block.roleName,
      teamName: teamNames.get(block.teamId ?? "") ?? row?.teamName ?? null,
      status: block.status,
      leftTeam: block.leftTeam ?? (!!row && leftWithTeam(row)),
      critical: false,
      note: block.note ?? row?.note ?? null,
      row,
      block,
    });
  }
  const takenBy = new Map(
    (board?.blockPeople ?? []).flatMap((block) =>
      (block.replaces ?? []).map((old) => [old.id, block.personName] as const),
    ),
  );
  for (const row of answers) {
    const post = row.activity === MEETING_POST;
    const roleName = row.roleName ?? row.teamName ?? "Sin función";
    add(row.personId, row.personName, {
      id: row.id,
      kind: post ? "post" : "activity",
      title: post ? roleName : row.activity,
      roleName,
      teamName: row.teamName,
      status: row.status,
      leftTeam: leftWithTeam(row),
      critical: false,
      note: row.note ?? null,
      row,
      takenBy: takenBy.get(row.id),
    });
  }
  return [...people.values()];
}

export const waitingPlaces = (person: PersonPlaces) =>
  person.places.filter((place) => isWaiting(place.status));

/** Who still has to answer something, critical posts first. */
export function waitingPeople(people: PersonPlaces[]) {
  const urgent = (person: PersonPlaces) =>
    Number(waitingPlaces(person).some((place) => place.critical));
  return people
    .filter((person) => waitingPlaces(person).length > 0)
    .sort((a, b) => urgent(b) - urgent(a));
}

/** Per team, how many people hold a place in it and how many still answer. */
export function teamPeople(people: PersonPlaces[]) {
  const teams = new Map<string, { assigned: number; waiting: number }>();
  for (const person of people) {
    const own = new Map<string, boolean>();
    for (const place of person.places) {
      const teamId = place.post?.team.id ?? place.block?.teamId;
      if (teamId) own.set(teamId, own.get(teamId) || isWaiting(place.status));
    }
    for (const [teamId, waits] of own) {
      const team = teams.get(teamId) ?? { assigned: 0, waiting: 0 };
      team.assigned += 1;
      team.waiting += Number(waits);
      teams.set(teamId, team);
    }
  }
  return teams;
}

export const placesStatus = (person: PersonPlaces) =>
  personStatus(person.places as unknown as ConfirmationRow[]);

const distinct = (names: string[]) => [...new Set(names)];
const activities = (n: number) =>
  `${n} ${n === 1 ? "actividad" : "actividades"}`;

/**
 * What a person does, in one line: «Voz · 2 actividades»; with a post already
 * confirmed, «Dirección musical ✓ · falta 1 actividad».
 */
export function placesLine(person: PersonPlaces) {
  const posts = person.places.filter((place) => place.kind === "post");
  const acts = person.places.filter((place) => place.kind === "activity");
  const waiting = acts.filter((place) => isWaiting(place.status)).length;
  const parts = posts.map((place) =>
    place.status === "confirmed"
      ? `${place.title} ✓`
      : place.status === "unavailable"
        ? `${place.title} (${place.leftTeam ? "dejó el equipo" : "no puede"})`
        : place.title,
  );
  if (!acts.length) return parts.join(" · ");
  if (!posts.length) {
    parts.push(...distinct(acts.map((place) => place.roleName)));
    if (acts.length > 1) parts.push(activities(acts.length));
  } else
    parts.push(
      waiting
        ? `${waiting === 1 ? "falta" : "faltan"} ${activities(waiting)}`
        : activities(acts.length),
    );
  return parts.join(" · ");
}

/** A place somebody has to be found for: nobody holds it, or who does cannot. */
export type Missing = {
  key: string;
  title: string;
  teamName: string | null;
  critical: boolean;
  personId?: string;
  personName?: string;
  leftTeam?: boolean;
  /** Already replaced in the draft: only publishing is left. */
  takenBy?: string;
  post?: Place["post"];
  block?: Place["block"];
};

/** Required posts with nobody or with a refusal, and refused activities. */
export function missingPlaces(
  board: Pick<PositionsBoard, "view"> | null,
  people: PersonPlaces[],
): Missing[] {
  const vacant = (board?.view.teams ?? []).flatMap((team) =>
    team.positions
      .filter((p) => p.priority !== "optional" && !p.assignment)
      .map((position): Missing => ({
        key: position.id,
        title: postLabel(team, position),
        teamName: team.name,
        critical: position.priority === "critical",
        post: { team, position },
      })),
  );
  const refused = people.flatMap((person) =>
    person.places
      .filter(
        (place) =>
          place.status === "unavailable" &&
          place.post?.position.priority !== "optional",
      )
      .map((place): Missing => ({
        key: place.id,
        title: place.title,
        teamName: place.teamName,
        critical: place.critical,
        personId: person.id,
        personName: person.name,
        leftTeam: place.leftTeam,
        takenBy: place.takenBy,
        post: place.post,
        block: place.block,
      })),
  );
  return [...refused, ...vacant].sort(
    (a, b) => Number(b.critical) - Number(a.critical),
  );
}
