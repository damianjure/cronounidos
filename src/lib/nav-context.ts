import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { areaLevels, specialRoles } from "./area-roles";
import type { NavAccess, NavContext } from "./nav";

export function navAccessFor(
  hasSession: boolean,
  hasApprovedMembership: boolean,
  profileApproved: boolean,
): Exclude<NavAccess, "loading"> {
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

/**
 * Pure so it can be tested. «Today» is read in each meeting's own timezone.
 * Only published meetings can be followed live; Producción/Admin follow any of
 * today's, everyone else only the ones they are assigned to. On other days
 * Producción/Admin get the next draft or published meeting.
 */
export function meetingFocus(
  rows: unknown,
  assignedMeetingIds: string[],
  producer: boolean,
  now = new Date(),
): Pick<NavContext, "live" | "next"> {
  const parsed = meetingRows.safeParse(rows);
  if (!parsed.success) return { live: null, next: null };
  const meetings = parsed.data
    .map((m) => ({ ...m, today: localDate(m.timezone ?? orgZone, now) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const today = meetings.find(
    (m) =>
      m.status === "published" &&
      m.date === m.today &&
      (producer || assignedMeetingIds.includes(m.id)),
  );
  const upcoming = producer
    ? meetings.find(
        (m) =>
          m.date >= m.today && (m.status === "published" || m.status === "draft"),
      )
    : undefined;
  return {
    live: today ? { meetingId: today.id } : null,
    next:
      !today && upcoming
        ? { meetingId: upcoming.id, published: upcoming.status === "published" }
        : null,
  };
}

/**
 * The caller's own roles; null when anything fails so the menu falls back.
 * Filtered by user explicitly: under RLS an admin can read everyone's rows.
 */
export async function loadNavContext(
  client: SupabaseClient,
  orgId?: string,
  knownUserId?: string,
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
      | string
      | undefined);
  const areasQuery = client
    .from("area_roles")
    .select("team_id,level,teams(name)")
    .eq("user_id", userId);
  const specialQuery = client
    .from("special_roles")
    .select("role")
    .eq("user_id", userId);
  const [areas, special, admin] = await Promise.all([
    org ? areasQuery.eq("org_id", org) : areasQuery,
    org ? specialQuery.eq("org_id", org) : specialQuery,
    org
      ? client.rpc("has_permission", {
          p_org: org,
          p_permission: "administer",
          p_team: null,
        })
      : Promise.resolve({ data: null, error: null }),
  ]);
  if (areas.error || special.error) return null;
  const context = toNavContext(
    areas.data,
    special.data,
    !admin.error && !!admin.data,
  );
  if (!context) return null;
  const producer = context.admin || context.special === "production";
  // A lookup failure only hides En vivo / Próxima; the rest of the menu stays.
  const since = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  const meetingsQuery = client
    .from("meeting_list")
    .select("id,date,status,timezone")
    .gte("date", since)
    .in("status", ["draft", "published"])
    .order("date")
    .limit(20);
  const [meetings, mine] = await Promise.all([
    org ? meetingsQuery.eq("org_id", org) : meetingsQuery,
    producer
      ? Promise.resolve({ data: [], error: null })
      : client.rpc("my_assignment_calendar"),
  ]);
  if (meetings.error || mine.error) return context;
  const assigned = z
    .array(z.object({ meeting_id: z.uuid() }))
    .safeParse(mine.data);
  return {
    ...context,
    ...meetingFocus(
      meetings.data,
      assigned.success ? assigned.data.map((a) => a.meeting_id) : [],
      producer,
    ),
  };
}
