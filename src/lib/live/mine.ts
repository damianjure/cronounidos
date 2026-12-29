import "server-only";
import { requireAccess } from "@/lib/auth";
import type { MyLiveBlocks } from "@/lib/live/now-next";
import {
  countsProgramSongs,
  parseWorshipView,
  sharedSongsOf,
} from "@/lib/worship/view";

// The activities of a meeting where this person is assigned (not declined, not
// replaced), read under RLS with their own session. Any failure means «nothing
// of mine» and the page simply omits «Te toca».
export async function loadMyLiveBlocks(
  meetingId: string,
): Promise<MyLiveBlocks> {
  const empty = { blockIds: [], fullName: null };
  try {
    const access = await requireAccess();
    if (access.state !== "approved") return empty;
    const profile = await access.client
      .from("profiles")
      .select("person_id")
      .eq("user_id", access.user.id)
      .maybeSingle();
    const personId = profile.data?.person_id as string | null | undefined;
    if (!personId) return empty;
    const [person, rows] = await Promise.all([
      access.client
        .from("people")
        .select("first_name,last_name")
        .eq("id", personId)
        .maybeSingle(),
      access.client
        .from("assignments")
        .select("block_id,manager_note")
        .eq("meeting_id", meetingId)
        .eq("person_id", personId)
        .is("replaced_by_id", null)
        .neq("status", "unavailable"),
    ]);
    const full = person.data
      ? `${person.data.first_name} ${person.data.last_name}`
      : null;
    const own = rows.data ?? [];
    const withBlock = own.filter((r) => r.block_id);
    const text = (r: { manager_note: unknown }) =>
      typeof r.manager_note === "string" ? r.manager_note.trim() : "";
    return {
      blockIds: withBlock.map((r) => r.block_id as string),
      fullName: full,
      // The person's own assignment rows: the read policy already limits them
      // to the person and to whoever can assign for the team. Nothing of
      // anyone else. A note on an activity goes with it; one on a meeting post
      // (no activity) goes with all of the person's turns.
      personalNotes: Object.fromEntries(
        withBlock.flatMap((r) =>
          text(r) ? [[r.block_id as string, text(r)]] : [],
        ),
      ),
      postNotes: own.filter((r) => !r.block_id && text(r)).map(text),
    };
  } catch {
    return empty;
  }
}

/** Song titles of one activity, in order (empty if the reader may not see them).
 *  What Música shared wins over the songs loaded in the programme. */
export async function loadBlockSongTitles(
  blockId: string,
  meetingId: string,
): Promise<string[]> {
  try {
    const access = await requireAccess();
    if (access.state !== "approved") return [];
    const day = await access.client.rpc("get_worship_view", {
      p_meeting: meetingId,
    });
    const view = day.error ? null : parseWorshipView(day.data);
    const shared = view ? sharedSongsOf(view, blockId) : [];
    if (shared.length || !countsProgramSongs(view))
      return shared.map((song) => song.title);
    const found = await access.client
      .from("block_songs")
      .select("sort_order,songs(title)")
      .eq("block_id", blockId)
      .order("sort_order");
    if (found.error || !found.data) return [];
    return (found.data as unknown as { songs: { title: string } | null }[])
      .map((row) => row.songs?.title?.trim() ?? "")
      .filter(Boolean);
  } catch {
    return [];
  }
}

/** Team names by id, to say whose each indication is. A failure leaves them
 *  ungrouped instead of breaking the screen. */
export async function loadTeamNames(): Promise<Record<string, string> | null> {
  try {
    const access = await requireAccess();
    if (access.state !== "approved") return null;
    const { data, error } = await access.client
      .from("teams")
      .select("id, name")
      .eq("org_id", access.orgId);
    if (error || !data) return null;
    return Object.fromEntries(
      data.map((team) => [team.id as string, team.name as string]),
    );
  } catch {
    return null;
  }
}
