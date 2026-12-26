import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { SortableBlock } from "@/components/editor/sortable-block";
import { blockSchema, copyForPreview } from "@/lib/editor/model";
import { songLeadRows } from "@/lib/editor/presentation";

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
      onSongLead: () => {},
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
it("songLeadRows lists songs in order with the lead and counts the missing ones", () => {
  const r = songLeadRows(
    block({ songLeads: { [uid(11)]: uid(1) } }),
    songs,
    people,
  );
  expect(r.rows.map((x) => [x.title, x.leadName])).toEqual([
    ["Grande es tu fidelidad", "Carla D."],
    ["Aquí estoy", null],
  ]);
  expect(r.missing).toBe(1);
});
it("the row shows the accordion, the missing count and one select per song", () => {
  const out = html(block({ songLeads: { [uid(11)]: uid(1) } }));
  expect(out).toContain("2 canciones");
  expect(out).toContain("1 sin voz principal");
  expect(out).toContain('aria-label="Voz principal de Aquí estoy"');
  expect(out).toContain("En esta actividad");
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
it("duplicating a meeting with songs keeps the lead voices", () => {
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
  expect(withSongs.blocks[0].songLeads).toEqual({ [uid(11)]: uid(1) });
  expect(without.blocks[0].songLeads).toEqual({});
});

// S14: a blocked account is offered only on the song it already leads.
it("offers a blocked lead only where they already lead, and keeps their name", () => {
  const out = renderToStaticMarkup(
    h(SortableBlock, {
      block: block({ songLeads: { [uid(11)]: uid(2) } }),
      people: [
        people[0],
        { ...people[1], blocked: true },
        { ...people[2], blocked: true },
      ],
      songs,
      onSongLead: () => {},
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
  const selects = [...out.matchAll(/<select.*?<\/select>/g)]
    .map((x) => x[0])
    .filter((x) => x.includes("Voz principal de"));
  expect(selects).toHaveLength(2);
  expect(selects[0]).toContain("Tomás B.");
  expect(selects[1]).not.toContain("Tomás B.");
  expect(selects.join("")).not.toContain("Sofi R.");
  expect(out.split("<select")[0]).toContain("Tomás B.");
});
