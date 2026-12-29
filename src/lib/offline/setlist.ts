import { songTitle } from "@/lib/agenda/model";
import { repertoireView } from "@/lib/music/repertoire";

type SetlistSong = { title: string; text?: string };

/**
 * get_repertoire (the Setlist this account sees) -> its songs by activity, in
 * order. Null when the answer is not a Setlist. `programSongs`: an activity
 * without any may still show the ones loaded in the programme; false once the
 * Setlist is the whole list.
 */
export function setlistByBlock(
  data: unknown,
): { songs: Map<string, SetlistSong[]>; programSongs: boolean } | null {
  const view = repertoireView.safeParse(data);
  if (!view.success) return null;
  const items: {
    songId: string;
    blockKey: string;
    position: number;
    title: string;
    artist?: string | null;
    key?: string | null;
  }[] =
    view.data.scope === "shared"
      ? (view.data.shared?.items ?? [])
      : view.data.items;
  const songs = new Map<string, SetlistSong[]>();
  for (const item of [...items].sort((a, b) => a.position - b.position))
    for (const block of [
      item.blockKey,
      ...(view.data.repeats ?? [])
        .filter((r) => r.songId === item.songId && r.blockKey === item.blockKey)
        .map((r) => r.alsoIn),
    ])
      songs.set(block, [
        ...(songs.get(block) ?? []),
        {
          title: songTitle(item.title, item.key),
          text: item.artist ?? undefined,
        },
      ]);
  return {
    songs,
    // Everybody but the audience already gets the programme's songs in the list.
    programSongs:
      view.data.scope === "shared" &&
      (!view.data.shared || view.data.programSongs !== false),
  };
}
