import type { z } from "zod";
import { coverageProgress } from "./coverage";
import type { staffing } from "./model";

type Staffing = z.infer<typeof staffing>;

/**
 * One team's posts in a meeting, split the way «Equipo» reads them: what has to
 * be solved (empty, or the person cannot), who has not answered yet and who
 * confirmed. The count and its colour are the coverage ones, so someone who has
 * not confirmed never counts. `null` when the team has no post here.
 */
export function teamBoard(view: Staffing, teamId: string) {
  const team = view.teams.find((t) => t.id === teamId);
  if (!team || team.positions.length === 0) return null;
  const unresolved = team.positions.filter(
    (p) => !p.assignment || p.assignment.status === "unavailable",
  );
  const confirmed = team.positions.filter(
    (p) => p.assignment?.status === "confirmed",
  );
  const waiting = team.positions.filter(
    (p) => !unresolved.includes(p) && !confirmed.includes(p),
  );
  const coverage = coverageProgress(
    team.positions.map((p) => ({
      meetingId: view.meetingId,
      teamId: team.id,
      teamName: team.name,
      roleId: p.id,
      roleName: p.role,
      priority: p.priority,
      status: p.assignment?.status ?? null,
    })),
  );
  return {
    team,
    closed: view.closed,
    coverage,
    unresolved,
    waiting,
    confirmed,
  };
}
