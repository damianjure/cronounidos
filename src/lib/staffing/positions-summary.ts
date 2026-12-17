import type { z } from "zod";
import { coverageProgress, type MatrixRow } from "./coverage";
import type { staffing } from "./model";

type Staffing = z.infer<typeof staffing>;

/**
 * «5 de 7 confirmados» and what is still missing, for the door to «Puestos» in
 * Preparar · Personas. Optional posts are not counted, as in the coverage bar.
 * Null when the meeting has no required posts.
 */
export function positionsSummary(view: Staffing, showNames = 2) {
  const required = view.teams.flatMap((team) =>
    team.positions.filter((position) => position.priority !== "optional"),
  );
  if (required.length === 0) return null;
  const open = required.filter(
    (position) => position.assignment?.status !== "confirmed",
  );
  const confirmed = required.length - open.length;
  const names = open.slice(0, showNames).map((position) => position.role);
  const rest = open.length - names.length;
  const missing =
    open.length === 0
      ? null
      : `${open.length === 1 ? "Falta" : "Faltan"} ${
          rest > 0
            ? `${names.join(", ")} y ${rest} más`
            : names.length > 1
              ? `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`
              : names[0]
        }`;
  return {
    headline: `${confirmed} de ${required.length} confirmados`,
    missing,
  };
}

/** Critical posts that still wait for a confirmed person («⚠ 1 crítico»). */
export function criticalOpen(view: Staffing) {
  return view.teams
    .flatMap((team) => team.positions)
    .filter(
      (position) =>
        position.priority === "critical" &&
        position.assignment?.status !== "confirmed",
    ).length;
}

export type TallyKey = "confirmed" | "pending" | "unavailable" | "vacant";
export const TALLY_LABEL: Record<TallyKey, string> = {
  confirmed: "Confirman",
  pending: "Pendientes",
  unavailable: "No pueden",
  vacant: "Sin asignar",
};
type Position = Staffing["teams"][number]["positions"][number];

/** The one bucket a post falls in; «Aún no lo sé» is still pending. */
export function positionState(position: Position): TallyKey {
  const status = position.assignment?.status;
  if (!status) return "vacant";
  if (status === "unsure") return "pending";
  return status;
}

/** Only the four known filters; anything else in the URL means «all». */
export function parseTally(value: string | undefined): TallyKey | null {
  return value && Object.hasOwn(TALLY_LABEL, value)
    ? (value as TallyKey)
    : null;
}

/** Required posts only: the base of the headline and of the four numbers. */
const isRequired = (position: Position) => position.priority !== "optional";

/** Whether a post is counted, and listed, under the number `key`. */
export function inTally(position: Position, key: TallyKey) {
  return isRequired(position) && positionState(position) === key;
}

/**
 * Confirman · Pendientes · No pueden and the posts nobody holds, counted over
 * the required posts, the same base as «5 de 7 confirmados»: the four numbers
 * add up to the headline's total, and tapping one lists exactly those posts.
 */
export function positionTally(view: Staffing): Record<TallyKey, number> {
  const tally = { confirmed: 0, pending: 0, unavailable: 0, vacant: 0 };
  for (const team of view.teams)
    for (const position of team.positions)
      if (isRequired(position)) tally[positionState(position)] += 1;
  return tally;
}

/** Optional posts, said apart because they count nowhere above. */
export function optionalPositions(view: Staffing) {
  return view.teams
    .flatMap((team) => team.positions)
    .filter((position) => !isRequired(position)).length;
}

/**
 * Coverage of each team (the same rule as the coverage bar). It says how many
 * required posts are confirmed; it does not say the team is «ready».
 */
/**
 * A team that needs nothing from the person: it has required posts, all of
 * them confirmed, and it was marked «Listo». With the ready state unknown it
 * is never complete, so nothing is hidden on a guess.
 */
export function isTeamComplete(
  team: { waitingPosts: boolean; total: number; open: string[] },
  ready?: { state: string },
) {
  return (
    !team.waitingPosts &&
    team.total > 0 &&
    team.open.length === 0 &&
    ready?.state === "ready"
  );
}

export function teamCoverage(
  view: Staffing,
  meetingId: string,
  ownEmpty = false,
) {
  return view.teams
    .filter(
      // A team with no posts stays listed for whoever can add its first one
      // and, with `ownEmpty`, for the person who staffs it.
      (team) =>
        team.positions.length > 0 ||
        (!view.closed && (team.configure || ownEmpty)),
    )
    .map((team) => {
      const progress = coverageProgress(
        team.positions.map((position): MatrixRow => ({
          meetingId,
          teamId: team.id,
          teamName: team.name,
          roleId: position.id,
          roleName: position.role,
          priority: position.priority,
          status: position.assignment?.status ?? null,
        })),
      );
      const required = team.positions.filter(
        (position) => position.priority !== "optional",
      );
      // Who is confirmed (one face per person) and the places still open.
      const faces = new Map<string, string>();
      for (const { assignment } of required)
        if (assignment?.status === "confirmed")
          faces.set(assignment.personId, assignment.personName);
      return {
        id: team.id,
        name: team.name,
        /** No posts, and this person cannot add them. */
        waitingPosts: team.positions.length === 0 && !team.configure,
        ...progress,
        faces: [...faces].map(([id, name]) => ({ id, name })),
        // «Voz 1», «Voz 2» when a role has more than one post in the team.
        open: required
          .filter((position) => position.assignment?.status !== "confirmed")
          .map((position) =>
            team.positions.filter((p) => p.role === position.role).length > 1
              ? `${position.role} ${position.index}`
              : position.role,
          ),
      };
    });
}
