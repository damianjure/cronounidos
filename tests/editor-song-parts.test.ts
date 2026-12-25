import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  copyForPreview,
  defaultCopyOptions,
  emptyBlock,
  snapshotSchema,
  type EditorSnapshot,
} from "@/lib/editor/model";
import { songNamesOfPart } from "@/lib/editor/presentation";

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

describe("songNamesOfPart", () => {
  it("lists the songs of one part in the block's song order", () => {
    const coro = part("Coro");
    const cierre = part("Cierre");
    const block = {
      songIds: [song(2), song(1)],
      songParts: { [song(1)]: coro.clientKey, [song(2)]: coro.clientKey },
    };
    expect(songNamesOfPart(block, catalog, coro.clientKey)).toEqual([
      "Camino del valle",
      "Casa de la mañana",
    ]);
    expect(songNamesOfPart(block, catalog, cierre.clientKey)).toEqual([]);
  });

  it("a song without a part, or in a part that no longer exists, shows in none", () => {
    const coro = part("Coro");
    const block = {
      songIds: [song(1), song(2)],
      songParts: { [song(1)]: crypto.randomUUID() },
    };
    expect(songNamesOfPart(block, catalog, coro.clientKey)).toEqual([]);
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

  it("copying a meeting with songs keeps each song in the copy of its part; without songs it drops them", () => {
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
    const withSongs = copyForPreview(source, {
      ...defaultCopyOptions,
      structure: true,
      songs: true,
    });
    const copied = withSongs.blocks[0];
    expect(copied.parts[0].clientKey).not.toBe(coro.clientKey);
    expect(copied.songParts).toEqual({ [song(1)]: copied.parts[0].clientKey });
    const without = copyForPreview(source, {
      ...defaultCopyOptions,
      structure: true,
      songs: false,
    });
    expect(without.blocks[0].songParts).toEqual({});
  });
});

describe("editor › canción dentro de una parte (UI)", () => {
  const detail = readFileSync(
    "src/components/editor/detail-songs-tab.tsx",
    "utf8",
  );
  const row = readFileSync("src/components/editor/sortable-block.tsx", "utf8");

  it("the detail asks in which part each song is played, only when the block has parts and songs", () => {
    expect(detail).toContain(
      "active.songIds.length > 0 && active.parts.length > 0",
    );
    expect(detail).toContain("¿En qué parte se toca cada canción? (opcional)");
    expect(detail).toContain('<option value="">Toda la actividad</option>');
  });

  it("the row shows the songs of each part under its title", () => {
    expect(row).toContain("songNamesOfPart(block, songs, part.clientKey)");
  });
});
