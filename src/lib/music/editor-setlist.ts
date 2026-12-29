import { z } from "zod";
import { SONGS_NOT_SHARED } from "@/lib/agenda/songs";
import { searchText } from "@/lib/editor/presentation";
import type { EditorBlock } from "@/lib/editor/model";
import { playedIn, repertoireView, type SongRepeat } from "./repertoire";

// The programme reads the songs from the Setlist, the only list of a meeting
// (owner, 29/12/2026). Nothing here writes.

/** «Grupos y especiales»: what `get_group_songs` lets this person see. */
export const groupSongsView = z.object({
  locked: z.boolean(),
  /** The Responsable of Música, the Coordinador or Admin. */
  watches: z.boolean(),
  blocks: z.array(
    z.object({
      blockKey: z.uuid(),
      name: z.string(),
      canLoad: z.boolean(),
      songs: z.array(
        z.object({
          id: z.uuid(),
          title: z.string(),
          lyrics: z.string(),
          /** Sent back when saving: a song changed meanwhile is refused. */
          version: z.string(),
        }),
      ),
    }),
  ),
});
export type GroupSongsView = z.infer<typeof groupSongsView>;

type SetlistSong = {
  id: string;
  title: string;
  blockKey: string;
  key: string | null;
  partKey: string | null;
};
export type EditorSetlist = {
  meetingId: string;
  canLoad: boolean;
  /** Null: Música did not share it and this person may not read it before. */
  songs: SetlistSong[] | null;
  /** The Setlist was never saved: the songs of the programme still count. */
  programSongs: boolean;
  /** Songs played in another activity too, besides the one the Setlist says. */
  repeats: SongRepeat[];
  groups: GroupSongsView["blocks"];
};

/** `get_repertoire` as the programme needs it; null when it could not be read. */
export function editorSetlist(
  meetingId: string,
  repertoire: unknown,
  groups: unknown,
): EditorSetlist | null {
  const read = repertoireView.safeParse(repertoire);
  if (!read.success) return null;
  const view = read.data;
  const items =
    view.scope === "shared" ? (view.shared?.items ?? null) : view.items;
  const group = groupSongsView.safeParse(groups);
  return {
    meetingId,
    canLoad: view.scope === "music" && view.canWrite && !view.locked,
    songs:
      items?.map((s) => ({
        id: s.songId,
        title: s.title,
        blockKey: s.blockKey,
        key: ("key" in s && s.key) || null,
        partKey: ("partKey" in s && s.partKey) || null,
      })) ?? null,
    programSongs:
      view.scope === "shared" || view.scope === "music"
        ? (view.programSongs ?? true)
        : false,
    repeats: view.repeats ?? [],
    groups: group.success ? group.data.blocks : [],
  };
}

export type BlockSetlistSong = Pick<
  SetlistSong,
  "id" | "title" | "key" | "partKey"
>;

/**
 * The songs of one activity: the Setlist's and, while it was never saved or
 * shared, the ones the programme already had. Without a Setlist to read (the
 * demo, a failed read) only the programme's.
 */
export function blockSetlist(
  setlist: EditorSetlist | null,
  block: Pick<EditorBlock, "clientKey" | "songIds" | "songKeys" | "songParts">,
  catalog: { id: string; name: string }[],
): { songs: BlockSetlistSong[]; note?: string } {
  const listed = setlist?.songs ?? null;
  const inSetlist = new Set(listed?.map((s) => s.id));
  const own =
    listed && !setlist?.programSongs
      ? []
      : block.songIds
          .filter((id) => !inSetlist.has(id))
          .map((id) => ({
            id,
            title:
              catalog.find((s) => s.id === id)?.name ?? "Canción sin nombre",
            key: block.songKeys?.[id] || null,
            partKey: block.songParts?.[id] ?? null,
          }));
  const songs = [
    ...(listed ?? []).filter((s) =>
      playedIn(setlist?.repeats, s.id, s.blockKey, block.clientKey),
    ),
    ...own,
  ];
  return !songs.length && setlist && !listed
    ? { songs, note: SONGS_NOT_SHARED }
    : { songs };
}

const GROUP_NAME =
  /\b(coro|coral|grupo|especial|solista|solo|duo|trio|cuarteto|quinteto|cancion|canciones|musica|himno)\b/;

/**
 * The activities where this person sings and loads the song, for the way in
 * from the programme. Anybody assigned may load, but a link in «Ofrenda» would
 * be noise: it needs a song already there or a name that says music.
 */
export function mySongBlocks(view: GroupSongsView | null) {
  if (!view || view.locked || view.watches) return [];
  return view.blocks.filter(
    (b) =>
      b.canLoad && (b.songs.length > 0 || GROUP_NAME.test(searchText(b.name))),
  );
}
