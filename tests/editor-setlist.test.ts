import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DetailSongsTab } from "@/components/editor/detail-songs-tab";
import { SortableBlock } from "@/components/editor/sortable-block";
import { SetlistProvider } from "@/components/editor/setlist-context";
import { SONGS_NOT_SHARED } from "@/lib/agenda/songs";
import { emptyBlock, type EditorBlock } from "@/lib/editor/model";
import {
  blockSetlist,
  editorSetlist,
  mySongBlocks,
} from "@/lib/music/editor-setlist";

// The programme shows the Setlist, the only list of a meeting (29/12/2026).
const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = uid(1);
const part = {
  clientKey: uid(7),
  title: "Cierre",
  personId: null,
  durationSeconds: 300,
  note: "",
  areaNotes: {},
};
const block: EditorBlock = {
  ...emptyBlock("Alabanza"),
  clientKey: uid(5),
  songIds: [uid(11), uid(12)],
  parts: [part],
};
const library = [11, 12, 13].map((n) => ({ id: uid(n), name: `Canción ${n}` }));
const item = (n: number, over: object = {}) => ({
  songId: uid(n),
  title: `Canción ${n}`,
  blockKey: block.clientKey,
  position: n,
  ...over,
});
const music = (over: object = {}) => ({
  scope: "music",
  version: 1,
  locked: false,
  canWrite: true,
  canShare: true,
  programSongs: false,
  blocks: [],
  items: [item(13, { key: "G", partKey: part.clientKey })],
  ...over,
});
const read = (view: object, groups: object | null = null) =>
  editorSetlist(meeting, view, groups);
const names = (view: ReturnType<typeof read>) =>
  blockSetlist(view, block, library).songs.map((s) => s.title);

describe("the songs of an activity in the editor", () => {
  it("are the Setlist's, once somebody saved it", () => {
    expect(names(read(music()))).toEqual(["Canción 13"]);
    expect(
      names(read(music({ items: [item(13, { blockKey: uid(6) })] }))),
    ).toEqual([]);
  });
  it("add the ones of the programme until then", () => {
    expect(
      names(read(music({ programSongs: true, items: [item(13), item(11)] }))),
    ).toEqual(["Canción 13", "Canción 11", "Canción 12"]);
  });
  it("are in the two activities when the programme plays the song in both", () => {
    const elsewhere = { items: [item(13, { blockKey: uid(6) })] };
    const pair = { songId: uid(13), blockKey: uid(6), alsoIn: uid(5) };
    expect(names(read(music({ ...elsewhere, repeats: [pair] })))).toEqual([
      "Canción 13",
    ]);
    expect(
      names(
        read(music({ ...elsewhere, repeats: [{ ...pair, blockKey: uid(8) }] })),
      ),
    ).toEqual([]);
  });
  it("say that Música did not share them, and never lose the ones already there", () => {
    const unshared = read({ scope: "shared", shared: null });
    expect(names(unshared)).toEqual(["Canción 11", "Canción 12"]);
    expect(
      blockSetlist(unshared, { ...block, songIds: [] }, library),
    ).toMatchObject({ songs: [], note: SONGS_NOT_SHARED });
  });
  it("are the programme's when the Setlist could not be read", () => {
    expect(editorSetlist(meeting, null, null)).toBeNull();
    expect(names(null)).toEqual(["Canción 11", "Canción 12"]);
  });
});

describe("«Canciones» in the activity", () => {
  const tab = (view: ReturnType<typeof read>) =>
    renderToStaticMarkup(
      h(SetlistProvider, {
        value: view,
        children: h(DetailSongsTab, {
          active: block,
          catalog: { songs: library } as never,
          hidden: false,
        }),
      }),
    );
  it("is read only and leads to the Setlist to load them", () => {
    const html = tab(read(music()));
    expect(html).toContain("Canción 13");
    expect(html).toContain("Tono G · Cierre");
    expect(html).not.toMatch(/<select|<input|<textarea/);
    expect(html).toContain(`href="/repertorio/${meeting}"`);
    expect(html).toContain("Cargar en el Setlist");
  });
  it("offers to look, not to load, to who may not", () => {
    const html = tab(read({ scope: "shared", shared: null }));
    expect(html).toContain("Ver el Setlist");
    expect(html).not.toContain("Cargar en el Setlist");
    expect(tab(read(music({ locked: true })))).toContain("Ver el Setlist");
  });
  it("shows the songs of a group with the lyrics they miss", () => {
    const groups = {
      locked: false,
      watches: true,
      blocks: [
        {
          blockKey: block.clientKey,
          name: "Coro",
          canLoad: true,
          songs: [{ id: uid(20), title: "Himno", lyrics: "", version: "v1" }],
        },
      ],
    };
    expect(tab(read(music(), groups))).toMatch(/Himno.*Falta la letra/);
  });
});

it("the row lists the Setlist's songs, without choosing the voice there", () => {
  const html = renderToStaticMarkup(
    h(SetlistProvider, {
      value: read(music()),
      children: h(SortableBlock, {
        block,
        songs: library,
        people: [],
        teams: [],
        time: { label: "10:00", dayOffset: 0 },
        onDuration: () => undefined,
        onDelete: () => undefined,
        onOpen: () => undefined,
      } as never),
    }),
  );
  expect(html).toContain('data-setlist-songs="true"');
  expect(html).toContain("Canción 13");
  expect(html).toContain("♪ Canción 13");
  expect(html).not.toContain("Canción 11");
});

it("who sings is led to the Setlist only from the activities with music", () => {
  const b = (name: string, songs: object[] = [], canLoad = true) => ({
    blockKey: uid(6),
    name,
    canLoad,
    songs,
  });
  const view = (over: object = {}) =>
    ({
      locked: false,
      watches: false,
      blocks: [
        b("Coro de niños"),
        b("Ofrenda"),
        b("Jóvenes", [
          { id: uid(20), title: "Himno", lyrics: "", version: "v1" },
        ]),
        b("Especial", [], false),
      ],
      ...over,
    }) as never;
  expect(mySongBlocks(view()).map((x) => x.name)).toEqual([
    "Coro de niños",
    "Jóvenes",
  ]);
  expect(mySongBlocks(view({ watches: true }))).toEqual([]);
  expect(mySongBlocks(view({ locked: true }))).toEqual([]);
  expect(mySongBlocks(null)).toEqual([]);
});
