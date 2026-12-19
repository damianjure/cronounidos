import { confirmationLabels } from "@/lib/confirmations/model";

type Status = keyof typeof confirmationLabels;
type Source = {
  teams: {
    id: string;
    name: string;
    /** Whether the caller may create posts for this team (plan + edit roles). */
    configure?: boolean;
    /** Whether the caller may assign people to its posts; absent in older payloads. */
    canAssign?: boolean;
    positions: {
      id: string;
      role: string;
      index: number;
      priority: string;
      assignment: { personName: string; status: string } | null;
    }[];
  }[];
};
export type TeamPosts = {
  name: string;
  lines: { id: string; text: string; vacant: boolean }[];
  /** Required posts nobody holds: what «Elegir quién» is for. */
  missing: number;
  /** What the database lets the viewer do with this team's posts. */
  configure: boolean;
  canAssign: boolean;
};

/**
 * What the activity's sheet shows of a team: its posts of the meeting, one line
 * each, from the staffing the editor already read. `null` (a read that failed
 * or was forbidden) gives nothing and the sheet stays as it was.
 */
export function teamPostsView(source: Source | null): Map<string, TeamPosts> {
  const out = new Map<string, TeamPosts>();
  for (const team of source?.teams ?? []) {
    const repeated = new Set(
      team.positions
        .map((p) => p.role)
        .filter((role, i, all) => all.indexOf(role) !== i),
    );
    const lines = team.positions.map((p) => {
      const name = repeated.has(p.role) ? `${p.role} ${p.index}` : p.role;
      const optional = p.priority === "optional" ? " (opcional)" : "";
      return {
        id: p.id,
        vacant: !p.assignment,
        text: p.assignment
          ? `${name} · ${p.assignment.personName} · ${
              confirmationLabels[p.assignment.status as Status] ??
              p.assignment.status
            }`
          : `${name} · Falta${optional}`,
      };
    });
    out.set(team.id, {
      name: team.name,
      lines,
      missing: team.positions.filter(
        (p) => !p.assignment && p.priority !== "optional",
      ).length,
      configure: team.configure === true,
      // Older payloads did not say: the link was always offered then.
      canAssign: team.canAssign !== false,
    });
  }
  return out;
}

/**
 * The link under a team's posts in the activity's sheet, worded for what the
 * viewer can do there. `null` when there is nothing to do on Personas, so
 * nobody is sent to a screen that would be empty for them.
 */
export function postsLinkLabel(team: TeamPosts): string | null {
  if (team.lines.length === 0) return team.configure ? "Pedir puestos" : null;
  if (!team.canAssign) return team.configure ? "Pedir puestos" : null;
  return team.missing > 0 ? "Elegir quién" : "Ver en Personas";
}
