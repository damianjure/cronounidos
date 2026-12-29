import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

// `setlist_songs`: the songs of the Setlist of each meeting, for the screens
// that count them or say where one was used. The database answers every song to
// who plans or loads, and only the shared ones to the rest.
const rows = z.array(
  z.object({
    meeting_id: z.uuid(),
    title: z.string(),
    meeting_date: z.string(),
    published: z.boolean(),
    song_id: z.uuid(),
  }),
);
export type SetlistSongRow = z.infer<typeof rows>[number];

/** Null when it could not be read: the caller keeps the programme's songs. */
export async function loadSetlistSongs(
  client: Pick<SupabaseClient, "rpc">,
  orgId: string,
  only: { meetings?: string[]; songs?: string[] },
): Promise<SetlistSongRow[] | null> {
  const { data, error } = await client.rpc("setlist_songs", {
    p_org: orgId,
    p_meetings: only.meetings ?? null,
    p_songs: only.songs ?? null,
  });
  const parsed = error ? null : rows.safeParse(data);
  return parsed?.success ? parsed.data : null;
}
