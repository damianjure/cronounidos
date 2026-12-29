import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { loadOfflineMeetings } from "@/lib/offline/meetings";

// Pasada en el celular (25/12/2026): la copia sin conexión mostraba las
// canciones cargadas en la actividad y no las del Setlist. Datos ficticios.
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const ORG = uuid(1),
  MEETING = uuid(2),
  REVISION = uuid(3),
  WORSHIP = uuid(4),
  OFFERING = uuid(5);
const own = (title: string, key: string) => [
  { sort_order: 0, musical_key: key, songs: { title, artist: null } },
];
const tables: Record<string, unknown[]> = {
  meetings: [
    { id: MEETING, title: "Domingo", published_revision_id: REVISION },
  ],
  meeting_revisions: [
    {
      id: REVISION,
      title: "Domingo",
      scheduled_start: "2031-03-02T13:00:00Z",
      timezone: "America/Argentina/Buenos_Aires",
      local_date: "2031-03-02",
    },
  ],
  meeting_blocks: [
    {
      revision_id: REVISION,
      client_key: WORSHIP,
      name: "Alabanza",
      duration_seconds: 600,
      block_songs: own("De la actividad", "C"),
    },
    {
      revision_id: REVISION,
      client_key: OFFERING,
      name: "Ofrenda",
      duration_seconds: 300,
      block_songs: own("Solo en la actividad", "D"),
    },
  ],
};
type Answer = { data: unknown; error: { code: string } | null };
const load = (repertoire: Answer) => {
  const query = (table: string) => {
    const chain: Record<string, unknown> = {
      then: (done: (value: unknown) => unknown) =>
        Promise.resolve({ data: tables[table], error: null }).then(done),
    };
    for (const step of ["select", "eq", "in", "order", "limit"])
      chain[step] = () => chain;
    return chain;
  };
  const client = {
    from: query,
    rpc: (name: string, args: unknown) => {
      expect(name).toBe("get_repertoire");
      expect(args).toEqual({ p_meeting: MEETING });
      return Promise.resolve(repertoire);
    },
  };
  return loadOfflineMeetings(client as never, ORG, [MEETING]);
};
const song = (n: number, title: string, position: number, key?: string) => ({
  songId: uuid(n),
  title,
  artist: "Artista ficticio",
  lyrics: null,
  blockKey: WORSHIP,
  position,
  ...(key ? { key } : {}),
});
const songs = async (repertoire: Answer) =>
  Object.fromEntries(
    ((await load(repertoire)) ?? []).flatMap((m) =>
      m.blocks.map((b) => [b.name, b.songs.map((s) => s.title)]),
    ),
  );

describe("la copia sin conexión muestra las canciones del Setlist", () => {
  it("con Setlist: sus canciones, su orden y sus tonos, sin mezclar con los de la actividad", async () => {
    expect(
      await songs({
        data: {
          scope: "sound_stream",
          playlist: null,
          items: [song(11, "Segunda", 1, "G"), song(10, "Primera", 0, "A")],
        },
        error: null,
      }),
    ).toEqual({
      Alabanza: ["Primera (A)", "Segunda (G)"],
      // Sonido, Multimedia y Música ya reciben en la lista las del programa.
      Ofrenda: [],
    });
  });

  it("sin guardar el Setlist quedan las de la actividad; guardado y compartido, no", async () => {
    const answer = (programSongs?: boolean) =>
      songs({
        data: {
          scope: "shared",
          programSongs,
          repeats: [{ songId: uuid(10), blockKey: OFFERING, alsoIn: WORSHIP }],
          shared: {
            version: 1,
            sharedAt: "2031-03-01T10:00:00Z",
            items: [song(10, "Compartida", 0)],
          },
        },
        error: null,
      });
    expect((await answer(true)).Ofrenda).toEqual(["Solo en la actividad (D)"]);
    expect((await answer(false)).Ofrenda).toEqual([]);
  });

  it("una canción que se toca en dos actividades está en las dos", async () => {
    const both = await songs({
      data: {
        scope: "sound_stream",
        repeats: [{ songId: uuid(10), blockKey: WORSHIP, alsoIn: OFFERING }],
        items: [song(10, "Primera", 0)],
      },
      error: null,
    });
    expect(both).toEqual({ Alabanza: ["Primera"], Ofrenda: ["Primera"] });
  });

  it("quien solo sirve recibe lo que Música compartió", async () => {
    const items = [song(10, "Compartida", 0, "E")];
    expect(
      (
        await songs({
          data: {
            scope: "shared",
            shared: { version: 1, sharedAt: "2031-03-01T10:00:00Z", items },
          },
          error: null,
        })
      ).Alabanza,
    ).toEqual(["Compartida (E)"]);
  });

  it("sin acceso al Setlist queda lo que lee de la actividad", async () => {
    expect(
      (await songs({ data: null, error: { code: "42501" } })).Alabanza,
    ).toEqual(["De la actividad (C)"]);
  });

  it("si el Setlist no se puede leer no arma una copia con otras canciones", async () => {
    expect(await load({ data: null, error: { code: "57014" } })).toBeNull();
    expect(await load({ data: { scope: "otra" }, error: null })).toBeNull();
  });
});
