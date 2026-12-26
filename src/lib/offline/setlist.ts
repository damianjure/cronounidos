import { songTitle } from "@/lib/agenda/model";
import { repertoireView } from "@/lib/music/repertoire";

type SetlistSong = { title: string; text?: string };

/**
 * get_repertoire (the Setlist this account sees) -> its songs by activity, in
 * order. Null when the answer is not a Setlist.
 */
export function setlistByBlock(
  data: unknown,
): Map<string, SetlistSong[]> | null {
  const view = repertoireView.safeParse(data);
  if (!view.success) return null;
  const items: {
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
    songs.set(item.blockKey, [
      ...(songs.get(item.blockKey) ?? []),
      {
        title: songTitle(item.title, item.key),
        text: item.artist ?? undefined,
      },
    ]);
  return songs;
}
