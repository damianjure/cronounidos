import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { readAll } from "@/lib/read-all";
import {
  loadSetlistSongs,
  type SetlistSongRow,
} from "@/lib/music/setlist-songs";

/**
 * «Ficha de canción, tramo 1» (DECISIONS 25/11/2026): el historial son las
 * reuniones donde la canción se usó, y sale del repertorio —en la base, las
 * canciones del Setlist y las cargadas antes en el programa publicado—. Solo
 * cuenta lo publicado:
 * un borrador todavía no es historial. Lee lo que la persona ya puede leer
 * (`read_content` por bloque), así que no amplía ningún acceso.
 */
export type SongHistoryEntry = {
  meetingId: string;
  title: string;
  date: string;
};

/** Las últimas reuniones que la ficha muestra; el resto no cambia nada. */
export const HISTORY_LIMIT = 5;

const entry = z.object({
  song_id: z.uuid(),
  meeting_blocks: z
    .object({
      meeting_revisions: z
        .object({
          meeting_id: z.uuid(),
          local_date: z.string().nullable(),
          published_at: z.string().nullable(),
          meetings: z
            .object({
              title: z.string(),
              date: z.string().nullable(),
            })
            .nullable(),
        })
        .nullable(),
    })
    .nullable(),
});

/** Por canción, sus reuniones de la más nueva a la más vieja, sin repetir. */
export function songHistory(
  rows: unknown,
  limit = HISTORY_LIMIT,
  setlist: SetlistSongRow[] = [],
  /** Meetings whose Setlist is the only list: their programme rows are old. */
  settled: ReadonlySet<string> = new Set(),
) {
  const history = new Map<string, SongHistoryEntry[]>();
  const parsed = z.array(z.unknown()).safeParse(rows);
  if (!parsed.success) return history;
  const seen = new Map<string, Set<string>>();
  for (const value of parsed.data) {
    const row = entry.safeParse(value);
    if (!row.success) continue;
    const revision = row.data.meeting_blocks?.meeting_revisions;
    if (!revision?.published_at || settled.has(revision.meeting_id)) continue;
    const date = revision.local_date ?? revision.meetings?.date ?? "";
    if (!date) continue;
    const byMeeting = seen.get(row.data.song_id) ?? new Set<string>();
    if (byMeeting.has(revision.meeting_id)) continue;
    byMeeting.add(revision.meeting_id);
    seen.set(row.data.song_id, byMeeting);
    const list = history.get(row.data.song_id) ?? [];
    list.push({
      meetingId: revision.meeting_id,
      title: revision.meetings?.title ?? "Reunión",
      date,
    });
    history.set(row.data.song_id, list);
  }
  for (const row of setlist) {
    if (!row.published) continue;
    const byMeeting = seen.get(row.song_id) ?? new Set<string>();
    if (byMeeting.has(row.meeting_id)) continue;
    byMeeting.add(row.meeting_id);
    seen.set(row.song_id, byMeeting);
    history.set(row.song_id, [
      ...(history.get(row.song_id) ?? []),
      { meetingId: row.meeting_id, title: row.title, date: row.meeting_date },
    ]);
  }
  for (const [songId, list] of history)
    history.set(
      songId,
      list
        .sort(
          (a, b) =>
            b.date.localeCompare(a.date) ||
            a.meetingId.localeCompare(b.meetingId),
        )
        .slice(0, limit),
    );
  return history;
}

/** Una lectura para todas las canciones de la página; un fallo deja la ficha sin historial. */
export async function loadSongHistory(
  client: SupabaseClient,
  orgId: string,
  ids: string[],
) {
  if (!ids.length) return new Map<string, SongHistoryEntry[]>();
  try {
    const [{ data, error }, setlist] = await Promise.all([
      readAll(
        () =>
          client
            .from("block_songs")
            .select(
              "song_id,meeting_blocks(meeting_revisions(meeting_id,local_date,published_at,meetings(title,date)))",
            )
            .eq("org_id", orgId)
            .in("song_id", ids),
        ["id"],
      ),
      loadSetlistSongs(client, orgId, { songs: ids }).catch(() => null),
    ]);
    const rows = error ? [] : data;
    // Without the Setlist's own uses, the programme's rows are all there is.
    const settled = setlist
      ? await loadSettled(client, rows).catch(() => [])
      : [];
    return songHistory(rows, HISTORY_LIMIT, setlist ?? [], new Set(settled));
  } catch {
    return new Map<string, SongHistoryEntry[]>();
  }
}

/** A failed read keeps every use, as before: better one too many than none. */
async function loadSettled(client: SupabaseClient, rows: unknown) {
  const parsed = z.array(entry).safeParse(rows);
  const meetings = parsed.success
    ? parsed.data.flatMap(
        (row) => row.meeting_blocks?.meeting_revisions?.meeting_id ?? [],
      )
    : [];
  if (!meetings.length) return [];
  const { data } = await client.rpc("settled_setlists", {
    p_meetings: [...new Set(meetings)],
  });
  return z.array(z.uuid()).catch([]).parse(data);
}
