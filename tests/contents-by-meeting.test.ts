import { expect, it } from "vitest";
import {
  groupByMonth,
  summarizeMeetings,
  usageText,
  withMissing,
  type ContentsInput,
} from "@/lib/contents/by-meeting";

const base = (over: Partial<ContentsInput> = {}): ContentsInput => ({
  meetings: [
    {
      id: "m1",
      title: "Culto del domingo",
      date: "2026-11-22",
      status: "published",
      series_id: "s1",
    },
    {
      id: "m2",
      title: "Culto del domingo",
      date: "2026-11-29",
      status: "draft",
      series_id: "s1",
    },
  ],
  revisions: [
    { id: "r0", meeting_id: "m1", revision: 1 },
    { id: "r1", meeting_id: "m1", revision: 2 },
    { id: "r2", meeting_id: "m2", revision: 1 },
  ],
  blocks: [
    { id: "b0", revision_id: "r0", name: "Bloque viejo" },
    { id: "b1", revision_id: "r1", name: "Bienvenida" },
    { id: "b2", revision_id: "r1", name: "Alabanza" },
    { id: "b3", revision_id: "r1", name: "Mensaje" },
    { id: "b4", revision_id: "r1", name: "Anuncios" },
    { id: "b5", revision_id: "r1", name: "Cierre" },
    { id: "c1", revision_id: "r2", name: "Alabanza" },
    { id: "c2", revision_id: "r2", name: "Mensaje" },
  ],
  blockSongs: [
    { block_id: "b2", song_id: "x1" },
    { block_id: "b2", song_id: "x2" },
    { block_id: "b0", song_id: "x3" },
  ],
  blockAnnouncements: [
    { block_id: "b4", announcement_id: "a1" },
    { block_id: "b4", announcement_id: "a2" },
  ],
  blockMessages: [{ block_id: "b3", message_id: "g1" }],
  resourceLinks: [
    { block_id: "b1", resource_id: "v1" },
    { block_id: "b4", resource_id: "v2" },
  ],
  series: [{ id: "s1", title: "Fe en acción" }],
  messages: [{ id: "g1", title: "Parte 2", slides_url: "https://canva.com/x" }],
  resources: [
    {
      id: "v1",
      title: "Video de bienvenida",
      url: "https://youtu.be/a",
      storage_path: null,
    },
    {
      id: "v2",
      title: "Afiche",
      url: "https://canva.com/b",
      storage_path: null,
    },
  ],
  songs: [
    { id: "x1", lyrics: "Letra" },
    { id: "x2", lyrics: "  " },
  ],
  preachers: new Map([["g1", "Pr. Gómez"]]),
  ...over,
});

it("summarizes the latest revision of each meeting", () => {
  const [m1] = summarizeMeetings(base());
  expect(m1).toMatchObject({
    series: "Fe en acción",
    songs: 2,
    songsWithoutLyrics: 1,
    announcements: 2,
    resources: 2,
    message: {
      title: "Parte 2",
      preacher: "Pr. Gómez",
      slidesUrl: "https://canva.com/x",
    },
  });
  // The old revision's block and song do not count.
  expect(m1.blocks.map((b) => b.name)).not.toContain("Bloque viejo");
  expect(m1.blocks.find((b) => b.name === "Bienvenida")?.links).toEqual([
    { id: "v1", title: "Video de bienvenida" },
  ]);
});

it("flags a missing message, no songs and songs without lyrics", () => {
  const [m1, m2] = summarizeMeetings(base());
  expect(m1.missing).toEqual(["1 canción sin letra"]);
  expect(m2.missing).toEqual(["Falta mensaje", "Sin canciones"]);
});

it("does not count «Sin enlace» as a missing item", () => {
  const [m1] = summarizeMeetings(
    base({
      resourceLinks: [],
      songs: [
        { id: "x1", lyrics: "a" },
        { id: "x2", lyrics: "b" },
      ],
    }),
  );
  expect(m1.blocks.every((b) => b.links.length === 0)).toBe(true);
  expect(m1.missing).toEqual([]);
  expect(withMissing([m1])).toEqual([]);
});

it("does not ask for a message in a meeting with no message block", () => {
  const list = summarizeMeetings(
    base({
      meetings: [
        {
          id: "m9",
          title: "Ensayo",
          date: "2026-11-25",
          status: "draft",
          series_id: null,
        },
      ],
      revisions: [{ id: "r9", meeting_id: "m9", revision: 1 }],
      blocks: [{ id: "z1", revision_id: "r9", name: "Pruebas de sonido" }],
    }),
  );
  expect(list[0].missing).toEqual([]);
  expect(list[0].message).toBeNull();
});

it("shows no preacher name when the person may not see it", () => {
  const [m1] = summarizeMeetings(base({ preachers: new Map() }));
  expect(m1.message?.preacher).toBeNull();
});

it("groups past meetings by month, newest first", () => {
  const mk = (date: string) => ({ id: date, date }) as never;
  const groups = groupByMonth([
    mk("2026-11-15"),
    mk("2026-11-01"),
    mk("2026-10-25"),
  ]);
  expect(groups.map((g) => [g.label, g.items.length])).toEqual([
    ["Noviembre de 2026", 2],
    ["Octubre de 2026", 1],
  ]);
});

it("describes where a catalog item is used", () => {
  const f = (iso: string) => `d:${iso}`;
  expect(usageText([], "2026-11-17", f)).toBe("Sin usar todavía");
  expect(
    usageText(["2026-11-22", "2026-11-22", "2026-11-01"], "2026-11-17", f),
  ).toBe("Usada en 2 reuniones · próxima: d:2026-11-22");
  expect(usageText(["2026-11-01"], "2026-11-17", f)).toBe(
    "Usada en 1 reunión · última: d:2026-11-01",
  );
});

it("counts the songs of the Setlist, not the ones left in the programme", () => {
  const list = summarizeMeetings(
    base({ setlistSongs: new Map([["m2", ["x1", "x2"]]]) }),
  );
  expect(list.map((m) => m.songs)).toEqual([0, 2]);
  expect(list[0].missing).toContain("Sin canciones");
  expect(list[1].missing).not.toContain("Sin canciones");
});
