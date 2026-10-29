import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { areaLevels, specialRoles } from "./area-roles";
import type { NavContext } from "./nav";

const areaRows = z.array(
  z.object({
    team_id: z.uuid(),
    level: z.enum(areaLevels),
    teams: z.object({ name: z.string() }).nullable(),
  }),
);
const specialRows = z.array(z.object({ role: z.enum(specialRoles) }));

/** Pure so it can be tested: rows from area_roles / special_roles plus the admin permission. */
export function toNavContext(
  areas: unknown,
  special: unknown,
  admin: boolean,
): NavContext | null {
  const a = areaRows.safeParse(areas);
  const s = specialRows.safeParse(special);
  if (!a.success || !s.success) return null;
  return {
    admin: admin || s.data[0]?.role === "admin",
    special: s.data[0]?.role ?? null,
    areas: a.data.map((row) => ({
      teamId: row.team_id,
      name: row.teams?.name ?? "Área",
      level: row.level,
    })),
  };
}

/** The caller's own roles under RLS; null when anything fails so the menu falls back. */
export async function loadNavContext(
  client: SupabaseClient,
  orgId?: string,
): Promise<NavContext | null> {
  const areasQuery = client
    .from("area_roles")
    .select("team_id,level,teams(name)");
  const specialQuery = client.from("special_roles").select("role");
  const [areas, special, admin] = await Promise.all([
    orgId ? areasQuery.eq("org_id", orgId) : areasQuery,
    orgId ? specialQuery.eq("org_id", orgId) : specialQuery,
    orgId
      ? client.rpc("has_permission", {
          p_org: orgId,
          p_permission: "administer",
          p_team: null,
        })
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (areas.error || special.error) return null;
  return toNavContext(areas.data, special.data, !admin.error && !!admin.data);
}
