import type { z } from "zod";
import type { staffing } from "./model";

type Staffing = z.infer<typeof staffing>;
type AnswerStatus = NonNullable<
  Staffing["teams"][number]["positions"][number]["assignment"]
>["status"];

export type TeamPositionRow = {
  id: string;
  role: string;
  optional: boolean;
  personName: string | null;
  status: AnswerStatus | null;
  /** Empty, or the person said they cannot: the Responsable has to act. */
  needsSomeone: boolean;
};

/**
 * The «Puestos 3/5» card of Mi equipo, from the same staffing read the meeting's
 * Puestos screen uses. It counts like Inicio (`teamStaffing`): optional posts do
 * not count, and a post counts once its person confirmed. `null` when the team
 * has no post in this meeting (or this person cannot staff it).
 */
export function teamPositions(view: Staffing, teamId: string) {
  const team = view.teams.find((t) => t.id === teamId);
  if (!team || team.positions.length === 0) return null;
  const rows: TeamPositionRow[] = team.positions.map((p) => ({
    id: p.id,
    role: p.role,
    optional: p.priority === "optional",
    personName: p.assignment?.personName ?? null,
    status: p.assignment?.status ?? null,
    needsSomeone: !p.assignment || p.assignment.status === "unavailable",
  }));
  const required = rows.filter((r) => !r.optional);
  return {
    confirmed: required.filter((r) => r.status === "confirmed").length,
    total: required.length,
    closed: view.closed,
    rows,
  };
}
