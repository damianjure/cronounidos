import { z } from "zod";
import type { ApprovedAccess } from "@/lib/staffing/board";
import { teamTones } from "@/lib/team-tone";

const teams = z.array(z.object({ id: z.string(), name: z.string() }));

/**
 * The tone of every team of the church, in the same order Personas uses, so a
 * team has the same pill everywhere. Null when the read fails: the screen then
 * falls back to the tone of the team's id.
 */
export async function readOrgTeamTones(
  access: ApprovedAccess,
): Promise<Map<string, number> | null> {
  try {
    const { data, error } = await access.client
      .from("teams")
      .select("id,name")
      .eq("org_id", access.orgId);
    if (error) return null;
    const rows = teams.parse(data);
    return rows.length ? teamTones(rows) : null;
  } catch {
    return null;
  }
}
