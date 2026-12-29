import { z } from "zod";
import type { ApprovedAccess } from "@/lib/staffing/board";
import { toneNames, type TeamToneNames } from "@/lib/activity-tone";

const teams = z.array(z.object({ id: z.string(), name: z.string() }));

/** Every team of the church, or null when the read fails. */
async function readTeams(access: ApprovedAccess) {
  try {
    const { data, error } = await access.client
      .from("teams")
      .select("id,name")
      .eq("org_id", access.orgId);
    if (error) return null;
    const rows = teams.parse(data);
    return rows.length ? rows : null;
  } catch {
    return null;
  }
}

/** The tone of every team of the church by its name. Null when the read fails. */
export async function readOrgToneNames(
  access: ApprovedAccess,
): Promise<TeamToneNames | null> {
  const rows = await readTeams(access);
  return rows && toneNames(rows);
}
