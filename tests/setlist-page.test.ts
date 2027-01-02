import { beforeEach, describe, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

// The whole Setlist page, as each area receives it.
const m = vi.hoisted(() => ({
  access: vi.fn(),
  songs: [] as unknown[],
  nav: true,
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
  usePathname: () => "/repertorio",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/lib/meeting-nav", async (original) => ({
  ...(await original<typeof import("@/lib/meeting-nav")>()),
  loadMeetingNav: async () => ({
    kind: m.nav ? "loaded" : "not-found",
    data: {
      title: "Domingo ficticio",
      date: "2027-01-03",
      time: "10:00",
      status: "scheduled",
      published: true,
      canPlan: false,
      canEdit: false,
      canShare: false,
      canStaff: false,
      teams: [],
    },
  }),
}));
// The closed sheet draws nothing: here it always shows what it holds.
vi.mock("@/components/music/song-row-sheet", () => ({
  SongRowSheet: (props: { children: unknown }) => props.children,
}));
import RepertoirePage from "../src/app/(interno)/repertorio/[id]/page";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const SPOTIFY = "https://open.spotify.com/track/0123456789012345678901";
const YOUTUBE = "https://www.youtube.com/watch?v=abcdefghijk";
const EMPTY = "Todavía no hay canciones";

const DENIED = { code: "42501", message: "Forbidden" };
const render = async (
  view: unknown,
  groups: unknown = null,
  refused: unknown = null,
) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: uid(99) },
    client: {
      rpc: async (name: string) => ({
        data:
          name === "get_repertoire"
            ? view
            : name === "get_group_songs"
              ? groups
              : null,
        error: name === "get_repertoire" ? refused : null,
      }),
      from: () => {
        const result = { data: m.songs, error: null };
        const chain: unknown = new Proxy(() => chain, {
          get: (_t, key) =>
            key === "then"
              ? (ok: (v: unknown) => unknown) =>
                  Promise.resolve(result).then(ok)
              : () => chain,
        });
        return chain;
      },
    },
  });
  const { prelude } = await prerender(
    await RepertoirePage({
      params: Promise.resolve({ id: uid(1) }),
      searchParams: Promise.resolve({}),
    }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const shared = (songId: string) => ({
  songId,
  title: "Camino",
  blockKey: uid(5),
  position: 1,
});
beforeEach(() => {
  m.songs = [];
  m.nav = true;
});

describe("Setlist sin acceso, abierto por la dirección", () => {
  const REFUSED = "No tenés acceso al setlist de esta reunión.";
  it("una falla no se confunde con falta de permiso y deja reintentar", async () => {
    const html = await render(null, null, { code: "XX000", message: "boom" });
    expect(html).toContain("No se pudo cargar el setlist. Reintentá.");
    expect(html).toContain("Reintentar</button>");
    expect(html).not.toContain(REFUSED);
    expect(await render(null, null, DENIED)).not.toContain("Reintentar");
  });
  it("vuelve a la reunión cuando la persona puede verla", async () => {
    const html = await render(null, null, DENIED);
    expect(html).toContain(REFUSED);
    expect(html).toMatch(
      new RegExp(
        `<a class="back-link" href="/cronograma/${uid(1)}">.*?Reunión</a>`,
      ),
    );
  });
  it("sin acceso tampoco a la reunión, vuelve a la lista", async () => {
    m.nav = false;
    const html = await render(null, null, DENIED);
    expect(html).toContain(REFUSED);
    expect(html).toMatch(
      /<a class="back-link" href="\/cronograma">.*?Reuniones<\/a>/,
    );
  });
});

describe("Setlist sin canciones", () => {
  it.each(["sound", "sound_stream"])("%s: explica por qué", async (scope) => {
    const html = await render({ scope, items: [] });
    expect(html).toContain(EMPTY);
    expect(html).toContain("Cuando A&amp;A las cargue, las ves acá.");
    expect(html).not.toContain("<ol");
  });
  it("con canciones, Sonido ve la lista y no el aviso", async () => {
    const html = await render({ scope: "sound", items: [shared(uid(2))] });
    expect(html).toContain("Camino");
    expect(html).not.toContain(EMPTY);
  });
  it("las otras áreas siguen igual", async () => {
    expect(
      await render({ scope: "multimedia", inPreparation: true, items: [] }),
    ).not.toContain(EMPTY);
    expect(await render({ scope: "shared", shared: null })).not.toContain(
      EMPTY,
    );
  });
});

describe("Setlist de Coordinación (30/12/2026)", () => {
  const copy = {
    version: 2,
    sharedAt: "2027-01-01T10:00:00Z",
    items: [{ ...shared(uid(2)), artist: "Autora", key: "Re" }],
  };
  const preparing = {
    items: [
      {
        ...shared(uid(3)),
        title: "Nueva",
        key: "La",
        spotifyUrl: SPOTIFY,
        youtubeUrl: YOUTUBE,
      },
    ],
  };
  it("ve la lista que Música prepara, marcada, con tono y enlaces", async () => {
    const html = await render({
      scope: "shared",
      shared: copy,
      preparation: preparing,
    });
    expect(html).toContain("En preparación");
    expect(html).toContain("Nueva");
    expect(html).toContain('<p class="muted">Tono La</p>');
    expect(html).toContain(`href="${SPOTIFY}"`);
    expect(html).toContain(`href="${YOUTUBE}"`);
    expect(html).not.toContain("Camino");
    expect(html).not.toContain("Compartido");
  });
  it("sin cambios pendientes ve la copia compartida", async () => {
    const html = await render({
      scope: "shared",
      shared: copy,
      preparation: null,
    });
    expect(html).toContain("Compartido · versión 2");
    expect(html).toContain("Autora · Tono Re");
    expect(html).not.toContain("En preparación");
  });
  it("vacía y sin compartir no dice que se está preparando", async () => {
    const html = await render({
      scope: "shared",
      shared: null,
      preparation: { items: [] },
    });
    expect(html).toContain("A&amp;A todavía no lo compartió");
    expect(html).not.toContain("En preparación");
  });
});

describe("Setlist de Música: escuchar la canción", () => {
  const music = (canWrite: boolean) => ({
    scope: "music",
    version: 1,
    locked: false,
    canWrite,
    canShare: false,
    blocks: [{ blockKey: uid(5), name: "Alabanza" }],
    items: [
      { ...shared(uid(2)), title: "Con enlaces" },
      { ...shared(uid(3)), title: "Sin enlaces", position: 2 },
    ],
  });
  const listen = (html: string) =>
    html.match(/<p class="song-listen">.*?<\/p>/g) ?? [];

  it.each([true, false])(
    "la hoja trae los que están cargados (escribe: %s)",
    async (canWrite) => {
      m.songs = [
        { id: uid(2), spotify_url: SPOTIFY, youtube_url: YOUTUBE },
        { id: uid(3), spotify_url: null, youtube_url: null },
      ];
      const rows = listen(await render(music(canWrite)));
      expect(rows).toHaveLength(1);
      expect(rows[0]).toContain(`href="${SPOTIFY}"`);
      expect(rows[0]).toContain(`href="${YOUTUBE}"`);
      expect(rows[0]).toContain("Spotify");
      expect(rows[0]).toContain("YouTube");
    },
  );
  it("uno solo cuando hay uno solo", async () => {
    m.songs = [{ id: uid(2), spotify_url: null, youtube_url: YOUTUBE }];
    const [row] = listen(await render(music(true)));
    expect(row).toContain("YouTube");
    expect(row).not.toContain("Spotify");
  });
});

describe("Una sola lista (29/12/2026)", () => {
  const part = { key: uid(7), title: "Cierre" };
  const music = (over: object = {}) => ({
    scope: "music",
    version: 1,
    locked: false,
    canWrite: true,
    canShare: true,
    blocks: [{ blockKey: uid(5), name: "Alabanza", parts: [part] }],
    items: [{ ...shared(uid(2)), partKey: part.key }],
    ...over,
  });
  it("elige en qué parte se toca, solo si la actividad tiene partes", async () => {
    const html = await render(music());
    expect(html).toContain("En qué parte se toca");
    expect(html).toMatch(new RegExp(`value="${part.key}" selected=""`));
    expect(
      await render(music({ blocks: [{ blockKey: uid(5), name: "Alabanza" }] })),
    ).not.toContain("En qué parte se toca");
  });
  it("quien carga en lugar de Música no ve la nota interna ni los acordes", async () => {
    expect(await render(music())).toContain("Guardar nota");
    const html = await render(music({ canPrivate: false }));
    expect(html).not.toContain("Nota interna");
    expect(html).not.toContain("Editar acordes");
    expect(html).toContain("Quitar canción");
  });

  const song = (lyrics: string) => ({
    id: uid(20),
    title: "Himno",
    lyrics,
    version: "visto",
  });
  const groups = (over: object = {}, block: object = {}) => ({
    locked: false,
    watches: true,
    blocks: [
      {
        blockKey: uid(6),
        name: "Coro",
        canLoad: true,
        songs: [song("")],
        ...block,
      },
    ],
    ...over,
  });
  it("«Grupos y especiales» avisa la letra que falta y deja completarla", async () => {
    const html = await render(music(), groups());
    expect(html).toContain("Falta la letra de 1");
    expect(html).toContain("Coro · Falta la letra");
    expect(html).toContain(`name="noteId" value="${uid(20)}"`);
    // What this person is looking at travels back, to notice a change.
    expect(html).toContain('name="version" value="visto"');
    expect(html).toContain("Letra (opcional)");
    // Loaded: nobody is asked for it any more.
    const done = await render(music(), groups({}, { songs: [song("Letra")] }));
    expect(done).not.toContain("Falta la letra");
  });
  it("quien canta los carga aunque no lea el Setlist; sin permiso solo se leen", async () => {
    const reader = { scope: "shared", shared: null };
    expect(await render(reader, groups({ watches: false }))).toContain(
      'name="noteId"',
    );
    for (const view of [
      groups({}, { canLoad: false }),
      groups({ locked: true }),
    ]) {
      const html = await render(reader, view);
      expect(html).toContain("Himno");
      expect(html).not.toContain('name="title"');
    }
    expect(await render(reader, groups({ blocks: [] }))).not.toContain(
      "Grupos y especiales",
    );
  });
});
