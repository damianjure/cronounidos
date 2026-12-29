import { z } from "zod";
import { songLinks } from "@/lib/media-links";
import type { AgendaSection } from "./model";

export const SONGS_NOT_SHARED = "Música todavía no compartió las canciones.";

// get_program_songs: per activity, the titles Música shared; without a shared
// list, only that there are songs prepared. `programSongs` false: Música saved
// and shared the Setlist, so what the programme had does not count any more.
export const programSongRows = z.array(
  z.object({
    blockKey: z.string(),
    shared: z.boolean(),
    programSongs: z.boolean().optional(),
    songs: z.array(
      z.object({
        title: z.string(),
        youtubeUrl: z.string().optional(),
        spotifyUrl: z.string().optional(),
      }),
    ),
  }),
);
export type ProgramSongs = z.infer<typeof programSongRows>[number];

/**
 * The songs of an activity in the consultation view: what Música shared wins;
 * otherwise what this account reads from the activity itself, unless the Setlist
 * already replaced it; otherwise the notice. The two lists are never mixed.
 */
export function agendaSongs(
  program: ProgramSongs | undefined,
  own: AgendaSection[],
): { songs: AgendaSection[]; note?: string } {
  if (program?.shared)
    return {
      songs: program.songs.map((song, i) => ({
        id: `song-${i}`,
        title: song.title,
        links: songLinks(song),
      })),
    };
  if (!program || (own.length && program.programSongs !== false))
    return { songs: own };
  return { songs: [], note: SONGS_NOT_SHARED };
}
