// Songs of an activity for the live «Sigue» card: title plus the lead voice
// of each one (block_songs.lead_person_id, Fase 3). Read under RLS from the
// browser, so a reader who may not see a name simply gets no name.
// Alabanza (S9): for meetings whose songs live in Música's shared repertoire
// the same card reads `get_worship_view` instead of block_songs.
import {
  countsProgramSongs,
  sharedSongsOf,
  type WorshipSong,
  type WorshipView,
} from "@/lib/worship/view";
export type SongRow = {
  block_id: string;
  song_id: string;
  sort_order: number;
  lead_person_id?: string | null;
  songs: { title: string } | { title: string }[] | null;
};
export type PersonRow = {
  id: string;
  first_name: string | null;
  last_name: string | null;
};
export type BlockSong = {
  /** Stable key for the row: the song, or the position when it comes from the
   *  day's shared repertoire (the compact read carries no song id, S9). */
  key: string;
  songId?: string;
  title: string;
  /** «Carla D.»; null when nobody leads it (or the reader may not see it). */
  leadName: string | null;
  /** True when a lead was assigned, even if the name could not be read;
   *  null when the database cannot say (column not there yet). */
  hasLead: boolean | null;
};
/** «Carla Díaz» -> «Carla D.»: short enough to read at arm's length. */
export function shortName(first: string | null, last: string | null) {
  const name = (first ?? "").trim();
  const initial = (last ?? "").trim().charAt(0);
  if (!name) return null;
  return initial ? `${name} ${initial.toUpperCase()}.` : name;
}
const titleOf = (songs: SongRow["songs"]) =>
  (Array.isArray(songs) ? songs[0]?.title : songs?.title)?.trim() || "Canción";
/** Rows of block_songs -> songs per block, in the order of the activity. */
export function groupBlockSongs(
  rows: SongRow[],
  people: PersonRow[],
  leadsKnown = true,
): Record<string, BlockSong[]> {
  const names = new Map(
    people.map((p) => [p.id, shortName(p.first_name, p.last_name)]),
  );
  const grouped: Record<string, BlockSong[]> = {};
  for (const row of [...rows].sort((a, b) => a.sort_order - b.sort_order)) {
    const leadId = row.lead_person_id ?? null;
    (grouped[row.block_id] ??= []).push({
      key: row.song_id,
      songId: row.song_id,
      title: titleOf(row.songs),
      leadName: leadId ? (names.get(leadId) ?? null) : null,
      hasLead: leadsKnown ? leadId !== null : null,
    });
  }
  return grouped;
}
/** A database that predates the lead-voice column answers with an error that
 *  names it: read again without the column instead of showing nothing. */
export function lacksLeadColumn(
  error: { code?: string; message?: string } | null | undefined,
) {
  if (!error) return false;
  return (
    error.code === "42703" ||
    error.code === "PGRST204" ||
    /lead_person_id/.test(error.message ?? "")
  );
}
/** People of the block whose role says they are in charge of it. */
export function responsibleNames(
  people: { name: string | null; role: string | null }[],
) {
  return people
    .filter((p) => p.name && /responsable/i.test(p.role ?? ""))
    .map((p) => p.name as string);
}
/** The day's songs read from `get_worship_view` (Alabanza nueva, S9): same
 *  three states as today for the voice, with the short name only for the
 *  people this reader may see. */
export function worshipBlockSongs(
  songs: WorshipSong[],
  people: PersonRow[],
): BlockSong[] {
  const names = new Map(
    people.map((p) => [p.id, shortName(p.first_name, p.last_name)]),
  );
  return songs.map((song) => {
    const named = song.leadIds
      .map((id) => names.get(id))
      .filter((name): name is string => Boolean(name));
    return {
      key: `posicion-${song.position}`,
      title: song.title,
      leadName: named.length ? named.join(" · ") : null,
      hasLead: song.leadIds.length > 0,
    };
  });
}
/** The songs to show for this activity: the shared repertoire when the day's
 *  read says these are Música's songs, and null — read block_songs as today —
 *  for meetings that still keep them in the program (S11). An empty list means
 *  the Setlist has none here, whatever the program had. */
export function sharedWorshipSongs(
  view: WorshipView | null,
  blockId: string | null | undefined,
  people: PersonRow[],
): BlockSong[] | null {
  if (!view || !blockId) return null;
  const songs = sharedSongsOf(view, blockId);
  return songs.length || !countsProgramSongs(view)
    ? worshipBlockSongs(songs, people)
    : null;
}
