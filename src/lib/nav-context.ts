import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { areaLevels, specialRoles } from "./area-roles";
import type { NavAccess, NavContext } from "./nav";

export function navAccessFor(
  hasSession: boolean,
  hasApprovedMembership: boolean,
  profileApproved: boolean,
): Exclude<NavAccess, "loading" | "unavailable"> {
  if (!hasSession) return "anonymous";
  return hasApprovedMembership && profileApproved ? "approved" : "pending";
}

/**
 * The approved membership the app works with. Same rule as `accessContext`
 * (src/lib/auth.ts): the lowest org id, so the menu and the server agree when
 * a person belongs to several organizations.
 */
export function primaryMembership(client: SupabaseClient, userId: string) {
  return client
    .from("memberships")
    .select("org_id")
    .eq("user_id", userId)
    .eq("status", "approved")
    .order("org_id")
    .limit(1)
    .maybeSingle();
}

const areaRows = z.array(
  z.object({
    team_id: z.uuid(),
    level: z.enum(areaLevels),
    teams: z
      .object({ name: z.string(), area_key: z.string().nullable() })
      .nullable(),
  }),
);
const specialRows = z.array(z.object({ role: z.enum(specialRoles) }));

/** Pure so it can be tested: rows from area_roles / special_roles plus the admin permission. */
export function toNavContext(
  areas: unknown,
  special: unknown,
  admin: boolean,
  pastor = false,
): NavContext | null {
  const a = areaRows.safeParse(areas);
  const s = specialRows.safeParse(special);
  if (!a.success || !s.success) return null;
  const global = s.data.find((row) => row.role === "admin")?.role;
  const program = a.data.find((row) => row.teams?.area_key === "program");
  return {
    admin: admin || global === "admin",
    // Pastor is its own access (pastor_access); the nav still names it «consulta».
    special: global === "admin" ? "admin" : pastor ? "consulta" : null,
    programLevel: program?.level ?? null,
    ...(program ? { programTeamId: program.team_id } : {}),
    areas: a.data.map((row) => ({
      teamId: row.team_id,
      name: row.teams?.name ?? "Equipo",
      level: row.level,
    })),
  };
}

const meetingRows = z.array(
  z.object({
    id: z.uuid(),
    date: z.string(),
    status: z.string(),
    timezone: z.string().nullable(),
  }),
);
const orgZone = "America/Argentina/Buenos_Aires";
const localDate = (timeZone: string, now: Date) => {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", { timeZone: orgZone }).format(now);
  }
};

/** Anyone may follow a visible published meeting today, in its own timezone. */
function liveMeeting(rows: unknown, now: Date): NavContext["live"] {
  const parsed = meetingRows.safeParse(rows);
  if (!parsed.success) return null;
  const today = parsed.data.find(
    (m) =>
      m.status === "published" &&
      m.date === localDate(m.timezone ?? orgZone, now),
  );
  return today ? { meetingId: today.id } : null;
}

export type PermissionAsker = (
  fn: "has_permission",
  args: Record<string, unknown>,
) => PromiseLike<{ data: unknown; error: unknown }>;

/**
 * The caller's own roles; null when anything fails so the menu falls back.
 * Filtered by user explicitly: under RLS an admin can read everyone's rows.
 */
export async function loadNavContext(
  client: SupabaseClient,
  orgId?: string,
  knownUserId?: string,
  // En el servidor, `permissionAsker` (permission-rpc.ts): la misma pregunta de
  // «administer» que ya hizo la página se responde sin otra consulta.
  askPermission: PermissionAsker = (fn, args) => client.rpc(fn, args),
): Promise<NavContext | null> {
  const userId =
    knownUserId ?? (await client.auth.getUser()).data.user?.id ?? undefined;
  if (!userId) return null;
  // profiles.org_id is only set once the account is linked to a person, so an
  // approved admin without that link falls back to their approved membership.
  const org =
    orgId ??
    ((
      await client
        .from("profiles")
        .select("org_id")
        .eq("user_id", userId)
        .maybeSingle()
    ).data?.org_id as string | undefined) ??
    ((await primaryMembership(client, userId)).data?.org_id as
      string | undefined);
  const areasQuery = client
    .from("area_roles")
    .select("team_id,level,teams(name,area_key)")
    .eq("user_id", userId);
  const specialQuery = client
    .from("special_roles")
    .select("role")
    .eq("user_id", userId);
  const pastorQuery = client
    .from("pastor_access")
    .select("user_id")
    .eq("user_id", userId);
  // A lookup failure only hides En vivo; the rest of the menu stays.
  const now = new Date();
  // A meeting's local date can be one day either side of the UTC date.
  const utcDate = (offset: number) =>
    new Date(now.getTime() + offset * 86_400_000).toISOString().slice(0, 10);
  const meetingsBase = client
    .from("meeting_list")
    .select("id,date,status,timezone");
  const meetingsQuery = (org ? meetingsBase.eq("org_id", org) : meetingsBase)
    .in("date", [utcDate(-1), utcDate(0), utcDate(1)])
    .eq("status", "published")
    .order("date")
    .limit(20);
  const [areas, special, admin, pastor, meetings] = await Promise.all([
    org ? areasQuery.eq("org_id", org) : areasQuery,
    org ? specialQuery.eq("org_id", org) : specialQuery,
    org
      ? askPermission("has_permission", {
          p_org: org,
          p_permission: "administer",
          p_team: null,
        })
      : Promise.resolve({ data: null, error: null }),
    org ? pastorQuery.eq("org_id", org) : pastorQuery,
    // Asked in the same round (it needs only the org, not the roles): one trip
    // less on every page. Dropped when the roles could not be read.
    meetingsQuery,
  ]);
  if (areas.error || special.error || pastor.error) return null;
  const context = toNavContext(
    areas.data,
    special.data,
    !admin.error && !!admin.data,
    (pastor.data?.length ?? 0) > 0,
  );
  if (!context) return null;
  if (meetings.error) return context;
  return { ...context, live: liveMeeting(meetings.data, now) };
}
