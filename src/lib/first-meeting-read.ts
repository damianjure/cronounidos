import type { SupabaseClient } from "@supabase/supabase-js";
import { firstMeetingCard, nextSunday } from "@/lib/first-meeting";
import { permissionRpc } from "@/lib/permission-rpc";

const DEFAULT_TIME = "10:00";
// Teams the roles screen suggests roles for: the ones worth naming.
const WITH_ROLES = ["music", "sound", "multimedia", "stream"];

/** Whether any meeting was ever published; `null` if that cannot be read. */
export async function anyPublished(client: SupabaseClient, orgId: string) {
  const published = await client
    .from("meetings")
    .select("id", { count: "exact", head: true })
    .eq("org_id", orgId)
    .is("parent_meeting_id", null)
    .not("published_revision_id", "is", null);
  return published.error ? null : published.count !== 0;
}

/**
 * The «Tu primera reunión» card, or null once any meeting was published (or if
 * that cannot be read; see `anyPublished`). Every read goes through the caller's own access.
 */
export async function loadFirstMeeting(
  client: SupabaseClient,
  orgId: string,
  today: string,
  published: boolean | null,
) {
  if (published !== false) return null;
  const [drafts, roles, people, teams, assign] = await Promise.all([
    client
      .from("meetings")
      .select("id,date,start_local_time")
      .eq("org_id", orgId)
      .eq("status", "draft")
      .is("owner_team_id", null)
      .is("parent_meeting_id", null)
      .gte("date", today)
      .order("date")
      .limit(1),
    client
      .from("roles")
      .select("team_id")
      .eq("org_id", orgId)
      .eq("active", true)
      .not("team_id", "is", null), // general roles belong to no team
    client
      .from("people")
      .select("id", { count: "exact", head: true })
      .eq("org_id", orgId)
      .eq("active", true),
    client
      .from("teams")
      .select("id,name,area_key")
      .eq("org_id", orgId)
      .eq("active", true)
      .in("area_key", WITH_ROLES)
      .order("name"),
    permissionRpc(client, "has_permission", {
      p_org: orgId,
      p_permission: "assign",
      p_team: null,
    }),
  ]);
  // Without the drafts the card could offer a second meeting: better no card.
  if (drafts.error) return null;
  const editable = await Promise.all(
    (teams.data ?? []).map((t) =>
      client.rpc("can_edit_roles_in", { p_org: orgId, p_team: t.id }),
    ),
  );
  const meeting = drafts.data?.[0];
  let draft = null;
  if (meeting) {
    const [snapshot, positions] = await Promise.all([
      client.rpc("get_editor_snapshot", { p_meeting: meeting.id }),
      client
        .from("meeting_required_positions")
        .select("id", { count: "exact", head: true })
        .eq("meeting_id", meeting.id),
    ]);
    if (snapshot.error || positions.error) return null;
    draft = {
      id: meeting.id as string,
      activities:
        (snapshot.data as { blocks?: unknown[] } | null)?.blocks?.length ?? 0,
      positions: positions.count ?? 0,
    };
  }
  const withRoles = new Set((roles.data ?? []).map((r) => r.team_id));
  const date = (meeting?.date as string | undefined) ?? nextSunday(today);
  return {
    date,
    time: meeting ? String(meeting.start_local_time).slice(0, 5) : DEFAULT_TIME,
    isDraft: !!meeting,
    ...firstMeetingCard({
      roles: roles.error
        ? null
        : { count: roles.data.length, teams: withRoles.size },
      lockedTeams: (teams.data ?? [])
        .filter((_, i) => editable[i]?.data === false)
        .map((t) => t.name as string),
      canEditRoles: editable.some((r) => r.data === true),
      people: people.error ? null : people.count,
      canAddPeople: assign.data === true,
      draft,
      date,
    }),
  };
}
