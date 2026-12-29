import { expect, it } from "vitest";
import { SONGS_NOT_SHARED, agendaSongs } from "@/lib/agenda/songs";

const own = [{ id: "a", title: "Sublime gracia (Re)" }];
const shared = {
  blockKey: "k",
  shared: true,
  songs: [
    {
      title: "Rey de reyes",
      youtubeUrl: "https://www.youtube.com/watch?v=abcdefghijk",
    },
    { title: "Digno es el Cordero" },
  ],
};

it("shows what Música shared, in order, over what the account reads itself", () => {
  const { songs, note } = agendaSongs(shared, own);
  expect(songs.map((s) => s.title)).toEqual([
    "Rey de reyes",
    "Digno es el Cordero",
  ]);
  expect(songs[0].links).toHaveLength(1);
  expect(songs[1].links).toEqual([]);
  expect(note).toBeUndefined();
});
it("keeps the account's own list while nothing is shared", () => {
  expect(agendaSongs({ blockKey: "k", shared: false, songs: [] }, own)).toEqual(
    { songs: own },
  );
});
it("says that Música has not shared when there are songs it cannot read", () => {
  expect(agendaSongs({ blockKey: "k", shared: false, songs: [] }, [])).toEqual({
    songs: [],
    note: SONGS_NOT_SHARED,
  });
});
it("says nothing for an activity without songs", () => {
  expect(agendaSongs(undefined, [])).toEqual({ songs: [] });
});
// Una sola lista (29/12/2026): guardado y compartido el Setlist, una canción
// quitada no vuelve por lo que el programa todavía guarda.
it("does not bring back what the programme had once the Setlist replaced it", () => {
  const row = { blockKey: "k", shared: false, programSongs: false, songs: [] };
  expect(agendaSongs(row, own)).toEqual({ songs: [], note: SONGS_NOT_SHARED });
  expect(agendaSongs({ ...row, shared: true }, own)).toEqual({ songs: [] });
  expect(agendaSongs({ ...row, programSongs: true }, own)).toEqual({
    songs: own,
  });
});
