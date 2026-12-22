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
