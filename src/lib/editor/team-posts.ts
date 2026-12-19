import { confirmationLabels } from "@/lib/confirmations/model";

type Status = keyof typeof confirmationLabels;
type Source = {
  teams: {
    id: string;
    name: string;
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
    });
  }
  return out;
}
