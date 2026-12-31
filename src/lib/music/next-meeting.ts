import type { SupabaseClient } from "@supabase/supabase-js";
import { repertoireView } from "@/lib/music/repertoire";

export type NextMusicMeeting = {
  id: string;
  title: string;
  date: string;
  version: number;
  /** First music block: where «Agregar a una reunión» puts the song. */
  blockKey: string;
  songIds: Set<string>;
  /** Its Setlist, in order. */
  songs: { id: string; title: string; key: string | null }[];
};

/**
 * The next upcoming meeting whose music the person can edit (not locked, with
 * at least one block). Reads only what the person's own permissions return:
 * a meeting they cannot write is skipped, and any failure yields null.
 */
export async function findNextMusicMeeting(
  client: SupabaseClient,
  today: string,
): Promise<NextMusicMeeting | null> {
  const rows = await client
    .from("meetings")
    .select("id,title,date")
    .is("parent_meeting_id", null)
    .gte("date", today)
    .in("status", ["draft", "published"])
    .order("date", { ascending: true })
    .limit(5);
  if (rows.error || !Array.isArray(rows.data)) return null;
  const meetings = rows.data as { id: string; title: string; date: string }[];
  const read = async (m: (typeof meetings)[number]) => ({
    m,
    found: await client.rpc("get_repertoire", { p_meeting: m.id }),
  });
  // The first one usually qualifies, so it is asked alone; only when it does
  // not, the rest are asked together instead of one after another.
  const first = meetings.slice(0, 1);
  for (const batch of [first, meetings.slice(1)]) {
    for (const { m, found } of await Promise.all(batch.map(read))) {
      const view = repertoireView.safeParse(found.data);
      if (found.error || !view.success || view.data.scope !== "music") continue;
      const v = view.data;
      if (!v.canWrite || v.locked || !v.blocks[0]) continue;
      return {
        id: m.id,
        title: m.title,
        date: m.date,
        version: v.version,
        blockKey: v.blocks[0].blockKey,
        songIds: new Set(v.items.map((i) => i.songId)),
        songs: [...v.items]
          .sort((a, b) => a.position - b.position)
          .map((i) => ({ id: i.songId, title: i.title, key: i.key ?? null })),
      };
    }
  }
  return null;
}
