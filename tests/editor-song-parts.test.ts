import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  copyForPreview,
  defaultCopyOptions,
  emptyBlock,
  snapshotSchema,
  type EditorSnapshot,
} from "@/lib/editor/model";
import { SortableBlock } from "@/components/editor/sortable-block";

const song = (n: number) =>
  `20000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const part = (title: string) => ({
  clientKey: crypto.randomUUID(),
  title,
  personId: null,
  durationSeconds: 300,
  note: "",
  areaNotes: {},
});
const catalog = [
  { id: song(1), name: "Casa de la mañana" },
  { id: song(2), name: "Camino del valle" },
];

describe("songs of each part in the row", () => {
  const render = (block: ReturnType<typeof emptyBlock>, partsOpenToken = 1) =>
    renderToStaticMarkup(
      createElement(SortableBlock, {
        block,
        people: [],
        songs: catalog,
        time: { label: "10:35", dayOffset: 0 },
        index: 0,
        count: 1,
        selected: false,
        busy: false,
        keyboardActive: false,
        keyboardTarget: false,
        partsOpenToken,
        onKeyboardToggle: () => {},
        onKeyboardMove: () => {},
        onKeyboardCancel: () => {},
        onSelect: () => {},
        onMove: () => {},
      }),
    );
  const names = (html: string) =>
    [...html.matchAll(/block-part-song">♪ ([^<]+)</g)].map((m) => m[1]);

  it("lists the songs of one part in the block's song order", () => {
    const coro = part("Coro");
    const block = {
      ...emptyBlock("Alabanza"),
      parts: [coro, part("Cierre")],
      songIds: [song(2), song(1)],
      songParts: { [song(1)]: coro.clientKey, [song(2)]: coro.clientKey },
    };
    expect(names(render(block))).toEqual([
      "Camino del valle",
      "Casa de la mañana",
    ]);
  });

  it("a song without a part, or in a part that no longer exists, shows in none", () => {
    const block = {
      ...emptyBlock("Alabanza"),
      parts: [part("Coro")],
      songIds: [song(1), song(2)],
      songParts: { [song(1)]: crypto.randomUUID() },
    };
    expect(names(render(block))).toEqual([]);
  });
});

describe("songParts in the snapshot", () => {
  it("defaults to none, so older snapshots keep parsing", () => {
    const parsed = snapshotSchema.shape.blocks.element.parse({
      ...emptyBlock("Alabanza"),
      songParts: undefined,
    });
    expect(parsed.songParts).toEqual({});
  });

  it("copying a meeting brings no songs, even when an older screen asks for them", () => {
    const coro = part("Coro");
    const cierre = part("Cierre");
    const block = {
      ...emptyBlock("Especial"),
      durationSeconds: 600,
      songIds: [song(1)],
      songParts: { [song(1)]: coro.clientKey },
      parts: [coro, cierre],
    };
    const source = {
      meetingId: crypto.randomUUID(),
      version: 1,
      revisionId: null,
      publishedRevisionId: null,
      metadata: {
        title: "Origen",
        date: "2026-12-20",
        startLocalTime: "10:00",
        timezone: "America/Argentina/Buenos_Aires",
        meetingTypeId: null,
        seriesId: null,
      },
      blocks: [block],
    } as unknown as EditorSnapshot;
    for (const songs of [true, false]) {
      const copied = copyForPreview(source, {
        ...defaultCopyOptions,
        structure: true,
        songs,
      }).blocks[0];
      expect(copied.parts[0].clientKey).not.toBe(coro.clientKey);
      expect(copied).toMatchObject({
        songIds: [],
        songKeys: {},
        songParts: {},
      });
    }
  });
});

describe("editor › canción dentro de una parte (UI)", () => {
  const detail = readFileSync(
    "src/components/editor/detail-songs-tab.tsx",
    "utf8",
  );

  it("the detail no longer asks the part: it is chosen in the Setlist", () => {
    expect(detail).not.toMatch(/<select|<input/);
  });
});
