import type { z } from "zod";
import { coverageProgress, type MatrixRow } from "./coverage";
import type { staffing } from "./model";

type Staffing = z.infer<typeof staffing>;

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
const TALLY_KEYS: readonly string[] = [
  "confirmed",
  "pending",
  "unavailable",
  "vacant",
];
type Position = Staffing["teams"][number]["positions"][number];

/** The one bucket a post falls in; «Aún no lo sé» is still pending. */
export function positionState(position: Position): TallyKey {
  const status = position.assignment?.status;
  if (!status) return "vacant";
  if (status === "unsure") return "pending";
  return status;
}

/** Only the four known states; anything else in the URL is ignored. */
export function parseTally(value: string | undefined): TallyKey | null {
  return value && TALLY_KEYS.includes(value) ? (value as TallyKey) : null;
}

/** Required posts only: the base of the one total of the screen. */
const isRequired = (position: Position) => position.priority !== "optional";

/** The required posts by state: together they add up to the total. */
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
      return {
        id: team.id,
        name: team.name,
        posts: team.positions.length,
        /** No posts, and this person cannot add them. */
        waitingPosts: team.positions.length === 0 && !team.configure,
        ...progress,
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
