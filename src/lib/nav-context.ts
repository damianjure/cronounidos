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
    start_local_time: z.string().nullish(),
    timezone: z.string().nullable(),
    published_revision_id: z.string().nullish(),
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

const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
const localMinutes = (timeZone: string, now: Date) =>
  minutes(
    new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
    }).format(now),
  );

/** En vivo enters the menu this long before the start. */
const LEAD_MINUTES = 60;
/** A live from yesterday still open after this was left open by mistake. */
const PAST_MIDNIGHT_MINUTES = 6 * 60;

/** Where a meeting stands against the clock of its own timezone. */
function clockOf(m: z.infer<typeof meetingRows>[number], now: Date) {
  const zone = m.timezone ?? orgZone;
  const days =
    (Date.parse(localDate(zone, now)) - Date.parse(m.date)) / 86_400_000;
  return {
    today: days === 0,
    timed: Boolean(m.start_local_time),
    /** Minutes since the start; negative before it. */
    since:
      days * 1440 +
      localMinutes(zone, now) -
      minutes(m.start_local_time ?? "00:00"),
  };
}

/** Planned minutes of each published program; empty when it cannot be read. */
async function plannedMinutes(client: SupabaseClient, revisions: string[]) {
  const total = new Map<string, number>();
  if (!revisions.length) return total;
  const { data } = await client
    .from("meeting_blocks")
    .select("revision_id,duration_seconds")
    .in("revision_id", revisions);
  for (const row of data ?? [])
    total.set(
      row.revision_id,
      (total.get(row.revision_id) ?? 0) + (row.duration_seconds ?? 0) / 60,
    );
  return total;
}

/**
 * Anyone may follow a visible published meeting from one hour before it starts
 * until its live is closed or, when nobody opened it, until its planned end.
 * With several, the running one; if none runs, the closest by time.
 */
async function liveMeeting(
  client: SupabaseClient,
  rows: unknown,
  now: Date,
): Promise<NavContext["live"]> {
  const parsed = meetingRows.safeParse(rows);
  if (!parsed.success) return null;
  const near = parsed.data
    .filter((m) => m.status === "published")
    .map((m) => ({ ...m, clock: clockOf(m, now) }))
    .filter(
      ({ clock }) =>
        clock.today ||
        (clock.timed && clock.since >= -LEAD_MINUTES && clock.since < 1440),
    );
  // Asked only around a meeting; a failed read leaves the clock to decide.
  if (!near.length) return null;
  const [states, planned] = await Promise.all([
    client
      .from("meeting_live_state")
      .select("meeting_id,status")
      .in(
        "meeting_id",
        near.map((m) => m.id),
      ),
    plannedMinutes(
      client,
      near.flatMap((m) =>
        m.clock.timed && m.clock.since >= 0 && m.published_revision_id
          ? [m.published_revision_id]
          : [],
      ),
    ),
  ]);
  const status = new Map(
    (states.data ?? []).map((row) => [row.meeting_id, row.status as string]),
  );
  const running = (id: string) =>
    ["running", "interrupted"].includes(status.get(id) ?? "");
  const [first] = near
    .filter((m) => {
      const { today, timed, since } = m.clock;
      if (status.get(m.id) === "finished") return false;
      if (running(m.id))
        return today || (since >= 0 && since < PAST_MIDNIGHT_MINUTES);
      if (!timed) return today;
      if (since < 0) return since >= -LEAD_MINUTES;
      const length = planned.get(m.published_revision_id ?? "");
      return length ? since < length : today;
    })
    .sort(
      (a, b) =>
        Number(running(b.id)) - Number(running(a.id)) ||
        Math.abs(a.clock.since) - Math.abs(b.clock.since),
    );
  return first ? { meetingId: first.id } : null;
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
    .select("id,date,status,start_local_time,timezone,published_revision_id");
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
  return { ...context, live: await liveMeeting(client, meetings.data, now) };
}
