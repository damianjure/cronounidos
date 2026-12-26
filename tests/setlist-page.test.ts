import { beforeEach, describe, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

// The whole Setlist page, as each area receives it.
const m = vi.hoisted(() => ({ access: vi.fn(), songs: [] as unknown[] }));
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
    kind: "loaded",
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

const render = async (view: unknown) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: uid(99) },
    client: {
      rpc: async (name: string) => ({
        data: name === "get_repertoire" ? view : null,
        error: null,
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
});

describe("Setlist sin canciones", () => {
  it.each(["sound", "sound_stream"])("%s: explica por qué", async (scope) => {
    const html = await render({ scope, items: [] });
    expect(html).toContain(EMPTY);
    expect(html).toContain("Cuando Música las cargue, las ves acá.");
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
