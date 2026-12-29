import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { SortableBlock } from "@/components/editor/sortable-block";
import { blockSchema, copyForPreview } from "@/lib/editor/model";

const uid = (n: number) =>
  `90000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const people = [
  { id: uid(1), name: "Carla D." },
  { id: uid(2), name: "Tomás B." },
  { id: uid(3), name: "Sofi R." },
];
const songs = [
  { id: uid(11), name: "Grande es tu fidelidad" },
  { id: uid(12), name: "Aquí estoy" },
];
const block = (extra = {}) =>
  blockSchema.parse({
    id: null,
    clientKey: uid(100),
    blockTypeId: null,
    teamId: null,
    name: "Alabanza",
    durationSeconds: 1500,
    visibility: "public",
    notes: "",
    fieldSchema: [],
    customFields: {},
    songIds: [uid(11), uid(12)],
    announcementIds: [],
    messageIds: [],
    resourceIds: [],
    responsibles: [
      { assignmentId: null, personId: uid(2), teamId: null, roleId: null },
    ],
    subactivities: [],
    ...extra,
  });
const html = (b = block(), withSongs = true) =>
  renderToStaticMarkup(
    h(SortableBlock, {
      block: b,
      people,
      songs: withSongs ? songs : undefined,
      time: { label: "10:35", dayOffset: 0 },
      index: 0,
      count: 3,
      selected: false,
      busy: false,
      keyboardActive: false,
      keyboardTarget: false,
      onKeyboardToggle: () => {},
      onKeyboardMove: () => {},
      onKeyboardCancel: () => {},
      onSelect: () => {},
      onMove: () => {},
    }),
  );

it("old snapshots without songLeads parse to an empty map", () => {
  expect(block().songLeads).toEqual({});
});
it("the row lists the songs to read: the voices are chosen in the Setlist", () => {
  const out = html(block({ songLeads: { [uid(11)]: uid(1) } }));
  expect(out).toContain("2 canciones");
  expect(out.indexOf("Aquí estoy")).toBeGreaterThan(
    out.indexOf("Grande es tu fidelidad"),
  );
  expect(out).not.toContain("Voz principal de");
  expect(out).not.toContain("sin voz principal");
});
it("the accordion never replaces the drag handle or the move menu", () => {
  const out = html();
  expect(out).toContain("Arrastrar Alabanza");
  expect(out).toContain("block-move-menu");
  // the open list lives inside the same <li> that dnd-kit moves
  expect(out.indexOf("block-songs")).toBeGreaterThan(
    out.indexOf("drag-handle"),
  );
  expect(out.match(/<li\b[^>]*data-drag-key/g)?.length).toBe(1);
});
it("a block without songs, or a client without the catalog, shows no accordion", () => {
  expect(html(block({ songIds: [] }))).not.toContain("block-songs");
  expect(html(block(), false)).toContain("Canción sin nombre");
});
it("duplicating a meeting brings no lead voices: its songs are not copied", () => {
  const b = block({ songLeads: { [uid(11)]: uid(1) } });
  const source = {
    meetingId: uid(500),
    version: 1,
    metadata: {
      title: "x",
      date: "2026-10-18",
      startLocalTime: "10:00",
      timezone: "America/Argentina/Buenos_Aires",
      meetingTypeId: null,
      seriesId: null,
    },
    blocks: [b],
  } as never;
  const withSongs = copyForPreview(source, {
    structure: true,
    songs: true,
  } as never);
  const without = copyForPreview(source, {
    structure: true,
    songs: false,
  } as never);
  expect(withSongs.blocks[0].songLeads).toEqual({});
  expect(without.blocks[0].songLeads).toEqual({});
});
