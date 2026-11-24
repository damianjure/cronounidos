"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import {
  groupBlockSongs,
  lacksLeadColumn,
  type BlockSong,
  type PersonRow,
  type SongRow,
} from "@/lib/live/songs";

// Songs (and their lead voice) of the given activities. The live snapshot does
// not carry them, so they are read straight from the browser under RLS, like
// the snapshot itself. Any failure leaves the list empty: the card still shows
// the activity, never an error in the middle of the meeting.
export function useBlockSongs(blockIds: string[]) {
  const key = blockIds.join(",");
  const [songs, setSongs] = useState<Record<string, BlockSong[]>>({});
  useEffect(() => {
    if (!key) return;
    let alive = true;
    void (async () => {
      try {
        const client = browserClient();
        const ids = key.split(",");
        const read = (columns: string) =>
          client
            .from("block_songs")
            .select(columns)
            .in("block_id", ids)
            .order("sort_order");
        let leadsKnown = true;
        let found = await read(
          "block_id,song_id,sort_order,lead_person_id,songs(title)",
        );
        if (found.error && lacksLeadColumn(found.error)) {
          leadsKnown = false;
          found = await read("block_id,song_id,sort_order,songs(title)");
        }
        if (found.error || !found.data) return;
        const rows = found.data as unknown as SongRow[];
        const leadIds = [
          ...new Set(rows.flatMap((r) => r.lead_person_id ?? [])),
        ];
        let people: PersonRow[] = [];
        if (leadIds.length) {
          const named = await client
            .from("people")
            .select("id,first_name,last_name")
            .in("id", leadIds);
          if (!named.error && named.data) people = named.data as PersonRow[];
        }
        if (alive) setSongs(groupBlockSongs(rows, people, leadsKnown));
      } catch {
        // Offline or blocked: the card keeps working without the songs.
      }
    })();
    return () => {
      alive = false;
    };
  }, [key]);
  return songs;
}
