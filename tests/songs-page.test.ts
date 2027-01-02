import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  historyIds: vi.fn(),
  next: vi.fn(async (): Promise<unknown> => null),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/app/(interno)/canciones/actions", () => ({
  addLibrarySong: vi.fn(),
  saveSongLyrics: vi.fn(),
  addSongToNextMeeting: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  redirect: vi.fn(),
  usePathname: () => "/recursos",
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/app/(interno)/cronograma/contenidos/actions", () => ({
  saveCatalogItem: vi.fn(),
  deleteCatalogItem: vi.fn(),
  saveSongMedia: vi.fn(),
  saveSongDetails: vi.fn(),
}));
vi.mock("@/lib/music/next-meeting", () => ({ findNextMusicMeeting: m.next }));
vi.mock("@/components/copy-lyrics-button", () => ({
  CopyLyricsButton: () => null,
}));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({
      children,
      ...props
    }: {
      children: import("react").ReactNode;
      "aria-label"?: string;
      title?: string;
      className?: string;
    }) =>
      React.createElement(
        "button",
        {
          "aria-label": props["aria-label"],
          title: props.title,
          className: props.className,
        },
        children,
      ),
  };
});
import { SongsLibrary } from "../src/components/songs/songs-library";

type Song = {
  id: string;
  title: string;
  artist: string | null;
  active: boolean;
  spotify_url: string | null;
  youtube_url: string | null;
};
const song = (n: number, title: string): Song => ({
  id: `40000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
  title,
  artist: "Artista ficticio",
  active: true,
  spotify_url: null,
  youtube_url: null,
});
let editor = true;
const mount = ({
  songs = [] as Song[],
  write = true,
  read = true,
  leads = false,
  library = false,
  edit = true,
  canDelete = true,
  suggestions = [] as unknown[],
  lyrics = {} as Record<string, string>,
  history = [] as unknown[],
  bpm = {} as Record<string, number>,
  chords = {} as Record<string, { chords: string; key: string | null }>,
  gaps = null as { lyrics: number; links: number } | null,
  played = [] as { song_id: string; last_played: string }[],
} = {}) => {
  editor = edit;
  m.rpc.mockImplementation(async (name: string) => {
    if (name === "has_permission") return { data: read, error: null };
    if (name === "can_edit_meetings") return { data: edit, error: null };
    if (name === "can_delete_song") return { data: canDelete, error: null };
    if (name === "can_write_music") return { data: write, error: null };
    if (name === "can_read_song_library") return { data: leads, error: null };
    if (name === "can_write_library") return { data: library, error: null };
    if (name === "suggest_library_songs")
      return { data: suggestions, error: null };
    if (name === "search_song_library") return { data: songs, error: null };
    if (name === "song_last_played") return { data: played, error: null };
    if (name === "library_song_gaps")
      return gaps
        ? {
            data: [{ without_lyrics: gaps.lyrics, without_links: gaps.links }],
            error: null,
          }
        : { data: null, error: { code: "42883", message: "missing" } };
    if (name === "library_song_meta")
      return {
        data: songs.map((s) => ({
          id: s.id,
          area_tag: "music",
          added_by_name: null,
        })),
        error: null,
      };
    return { data: null, error: null };
  });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: {
      rpc: (name: string, args: unknown) => m.rpc(name, args),
      // `songs` is the song sheet (bpm and lyrics), `block_songs` the history and
      // `song_private` los acordes de Música (7.4).
      from: (table: string) =>
        table === "block_songs"
          ? {
              select: () => ({
                eq: () => ({
                  in: (column: string, ids: string[]) => {
                    m.historyIds(column, ids);
                    return Promise.resolve({ data: history, error: null });
                  },
                }),
              }),
            }
          : table === "song_private"
            ? {
                select: () => ({
                  in: () =>
                    Promise.resolve({
                      data: songs.flatMap((x) =>
                        chords[x.id]
                          ? [
                              {
                                song_id: x.id,
                                chords: chords[x.id].chords,
                                chords_key: chords[x.id].key,
                              },
                            ]
                          : [],
                      ),
                      error: null,
                    }),
                }),
              }
            : {
                select: () => ({
                  in: () =>
                    Promise.resolve({
                      data: songs.map((x) => ({
                        id: x.id,
                        bpm: bpm[x.id] ?? null,
                        lyrics_url: null,
                        lyrics: lyrics[x.id] ?? null,
                      })),
                      error: null,
                    }),
                }),
              },
    },
  });
};
const render = async (params: Record<string, string> = {}) => {
  const { prelude } = await prerender(
    await SongsLibrary({ query: params, canEdit: editor }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
beforeEach(() => vi.resetAllMocks());

it("is titled «Canciones», with the search first and «+ Agregar» in a closed sheet", async () => {
  mount({ songs: [song(1, "Cuán grande es Él")] });
  const html = await render();
  expect(html).toContain('<h2 class="sr-only">Canciones</h2>');
  expect(html).not.toContain("Biblioteca de canciones");
  const search = html.indexOf("Buscar por título o artista");
  const add = html.indexOf("+ Agregar");
  expect(search).toBeGreaterThan(-1);
  expect(add).toBeGreaterThan(search);
  expect(html).toMatch(/<details class="panel add-song"(?![^>]*\bopen\b)/);
});

it("opens the add sheet when typing a new title and warns about a duplicate", async () => {
  mount({
    songs: [song(1, "Cuán grande es Él")],
    suggestions: [
      { id: "x", title: "Cuán grande es Él", artist: null, area_tag: "music" },
    ],
  });
  const html = await render({ nuevo: "Cuán grande" });
  expect(html).toMatch(/<details class="panel add-song"[^>]*\bopen\b/);
  expect(html).toContain("Ya existe: «Cuán grande es Él» · Música");
});

it("first use: says nothing is loaded yet and offers the first song", async () => {
  mount();
  const html = await render();
  expect(html).toContain("Todavía no cargaste canciones");
  expect(html).toContain(
    "Agregá las que usan en las reuniones y quedan listas para armar el setlist.",
  );
  expect(html).toContain('href="/recursos?tab=canciones&amp;agregar=1"');
  expect(html).toContain("Agregar la primera canción");
  const opened = await render({ agregar: "1" });
  expect(opened).toMatch(/<details class="panel add-song"[^>]*\bopen\b/);
});

it("a search without results is a different state and offers to add it", async () => {
  mount();
  const html = await render({ q: "zzz" });
  expect(html).toContain("No encontramos “zzz”. ¿La agregás?");
  expect(html).not.toContain("Todavía no cargaste canciones");
  expect(html).toContain('href="/recursos?tab=canciones&amp;nuevo=zzz"');
});

it("someone who cannot write never sees add affordances", async () => {
  mount({ write: false, edit: false });
  const html = await render();
  expect(html).not.toContain("+ Agregar");
  expect(html).not.toContain("Agregar la primera canción");
  expect(html).toContain("Todavía no hay canciones");
  const found = await render({ q: "zzz" });
  expect(found).not.toContain("¿La agregás?");
  expect(found).toContain("No encontramos");
});

it("offers Todas · Música · Coro (no «Coro y Música») and filters in the query", async () => {
  mount({ songs: [song(1, "Cuán grande es Él")] });
  const html = await render({ q: "grande", etiqueta: "choir" });
  const nav = html.match(
    /<nav[^>]*aria-label="Filtrar por etiqueta"[^>]*>(.*?)<\/nav>/,
  );
  expect(nav).not.toBeNull();
  const labels = [...nav![1].matchAll(/<a [^>]*>([^<]+)</g)].map((x) => x[1]);
  expect(labels).toEqual(["Todas", "Música", "Coro"]);
  expect(nav![1]).toMatch(/<a [^>]*aria-current="page"[^>]*>Coro</);
  expect(nav![1]).toContain("etiqueta=music");
  // Searching keeps the chosen tag.
  expect(html).toContain(
    '<input type="hidden" name="etiqueta" value="choir"/>',
  );
  expect(nav![1]).toContain("q=grande");
  expect(m.rpc).toHaveBeenCalledWith("search_song_library", {
    p_org: "org",
    p_query: "grande",
    p_page: 1,
    p_tags: ["choir", "both"],
  });
});

it("sends the lyrics and performer filters, keeps them in links and shows the summary", async () => {
  mount({ songs: [song(1, "Cuán grande es Él")] });
  const html = await render({
    letra: "sin",
    interprete: "Hillsong",
    etiqueta: "music",
  });
  const call = m.rpc.mock.calls.find((c) => c[0] === "search_song_library")!;
  expect(call[1]).toMatchObject({
    p_tags: ["music", "both"],
    p_lyrics: "without",
    p_artist: "Hillsong",
  });
  expect(html).toContain("Música · Sin letra · Hillsong");
  expect(html).toContain("Limpiar filtros");
  expect(html).toContain("letra=sin");
  expect(html).toContain("interprete=Hillsong");
});

it("ignores an unknown lyrics value instead of sending it", async () => {
  mount({ songs: [song(1, "Cuán grande es Él")] });
  await render({ letra: "raro" });
  const call = m.rpc.mock.calls.find((c) => c[0] === "search_song_library")!;
  expect(call[1]).not.toHaveProperty("p_lyrics");
});

// Decisión del propietario (10/12/2026): páginas de 10 con «Anterior / Siguiente»
// y el total real («1–10 de 120»); sin el plegable «Ver las N restantes». La base
// entrega 50 por página y la pantalla corta de a 10.
const withTotal = (songs: Song[], total: number) =>
  songs.map((s) => ({ ...s, total }));
const fourteen = () =>
  Array.from({ length: 14 }, (_, i) => song(i + 1, `Canción ${i + 1}`));
const nav = (html: string) =>
  html.match(
    /<nav[^>]*aria-label="Páginas de canciones"[^>]*>(.*?)<\/nav>/,
  )?.[1] ?? "";

it("shows 10 songs per page with «Siguiente» and the real total, without the fold", async () => {
  mount({ songs: withTotal(fourteen(), 120) });
  const html = await render();
  expect(html).toContain("Canción 10");
  expect(html).not.toContain("Canción 11");
  expect(html).not.toContain("Ver las");
  expect(nav(html)).toContain("1–10 de 120");
  expect(nav(html)).toContain("Siguiente");
  expect(nav(html)).not.toContain("Anterior");
  expect(html).toContain("120 canciones");
});

it("page 2 shows the rest of the database page, with «Anterior» and no «Siguiente»", async () => {
  mount({ songs: withTotal(fourteen(), 14) });
  const html = await render({ page: "2" });
  expect(html).toContain("Canción 11");
  expect(html).toContain("Canción 14");
  expect(html).not.toContain("Canción 10<");
  expect(nav(html)).toContain("11–14 de 14");
  expect(nav(html)).toContain("Anterior");
  expect(nav(html)).not.toContain("Siguiente");
});

it("asks the database for its own 50-row page that holds the screen page", async () => {
  mount({ songs: withTotal(fourteen(), 400) });
  await render({ page: "6" });
  expect(m.rpc).toHaveBeenCalledWith(
    "search_song_library",
    expect.objectContaining({ p_page: 2 }),
  );
  m.rpc.mockClear();
  await render({ page: "5" });
  expect(m.rpc).toHaveBeenCalledWith(
    "search_song_library",
    expect.objectContaining({ p_page: 1 }),
  );
});

it("offers «Siguiente» when the database page has more rows than the screen shows", async () => {
  const many = Array.from({ length: 51 }, (_, i) =>
    song(i + 1, `Canción ${i + 1}`),
  );
  mount({ songs: withTotal(many, 51) });
  const html = await render({ page: "5" });
  expect(html).toContain("Canción 41");
  expect(html).toContain("Canción 50");
  expect(nav(html)).toContain("41–50 de 51");
  expect(nav(html)).toContain("Siguiente");
});

it("a database without the total column still paginates, without «de N»", async () => {
  mount({ songs: fourteen() });
  const html = await render();
  expect(nav(html)).toContain("1–10");
  expect(nav(html)).not.toContain(" de ");
  expect(nav(html)).toContain("Siguiente");
});

it("ignores an unknown tag instead of sending it", async () => {
  mount({ songs: [song(1, "Cuán grande es Él")] });
  await render({ etiqueta: "otra" });
  expect(m.rpc).toHaveBeenCalledWith("search_song_library", {
    p_org: "org",
    p_query: "",
    p_page: 1,
  });
  // No filter keys at all: a database without the tag-filter migration still answers.
  const call = m.rpc.mock.calls.find((c) => c[0] === "search_song_library")!;
  expect(call[1]).not.toHaveProperty("p_tags");
  expect(call[1]).not.toHaveProperty("p_lyrics");
  expect(call[1]).not.toHaveProperty("p_artist");
});

it("a tag filter on a database without the migration falls back to the full list with a notice", async () => {
  mount({ songs: [song(1, "Cuán grande es Él")] });
  const base = m.rpc.getMockImplementation()!;
  m.rpc.mockImplementation(
    async (name: string, args: Record<string, unknown>) =>
      name === "search_song_library" && "p_tags" in args
        ? { data: null, error: { message: "Could not find the function" } }
        : base(name, args),
  );
  const html = await render({ etiqueta: "choir" });
  expect(html).toContain("Cuán grande es Él");
  expect(html).toContain("Los filtros todavía no están disponibles");
});

it("shows the library to a Música collaborator who may write but lacks org-wide read_content", async () => {
  mount({ songs: [song(3, "Canción de Música")], read: false, write: true });
  const html = await render();
  expect(html).toContain("Canción de Música");
  expect(html).not.toContain(
    "Para Coordinación, Admin, Responsables, A&amp;A y Multimedia",
  );
});

it("names Coordinación when the library is unavailable", async () => {
  mount({ read: false, write: false });
  expect(await render()).toContain(
    "Para Coordinación, Admin, Responsables, A&amp;A y Multimedia.",
  );
});

// V2 E13 · D5.
it("announces «Canción agregada» as a brief toast only after the song was added", async () => {
  mount();
  expect(await render({ ok: "1" })).toContain(
    'data-flash-toast="Canción agregada"',
  );
  expect(await render()).not.toContain("data-flash-toast");
  expect(await render({ error: "datos" })).not.toContain("data-flash-toast");
});

const SP = "https://open.spotify.com/track/0123456789012345678901";

it("shows ▶ and the Spotify/YouTube buttons only for the links that exist", async () => {
  const withSp = { ...song(1, "Con enlace"), spotify_url: SP };
  mount({ songs: [withSp] });
  const html = await render();
  // Only the links that exist are drawn: Spotify opens from ▶ and from the unfolded row.
  expect(html).toContain(`href="${SP}"`);
  expect(html).toContain("Spotify (se abre en otra pestaña)");
  expect(html).toContain('aria-label="Escuchar «Con enlace» en Spotify');
  expect(html).not.toContain("YouTube (se abre");
});

it("marks only what is missing and unfolds the lyrics in the row", async () => {
  const s = song(1, "Cuán grande es Él");
  mount({ songs: [s], lyrics: { [s.id]: "Señor, mi Dios" } });
  const full = await render({ song: song(1, "x").id });
  const html = full.slice(full.indexOf('<ul class="song-list">'));
  expect(html).not.toContain("sin letra");
  expect(html).not.toContain("Con letra");
  expect(html).toContain("Señor, mi Dios");
  expect(html).toContain("Editar letra");
});

it("«Sin letra» shows in the list, with the load form for music writers", async () => {
  mount({ songs: [song(1, "Océanos")], write: true });
  const html = await render({ song: song(1, "x").id });
  expect(html).toContain("· sin letra");
  expect(html).toContain(">Guardar<");
  expect(html).toContain('name="songId"');
  expect(html).toContain('maxLength="20000"');
  expect(html).toContain("Una línea en blanco empieza una diapositiva nueva");
});

it("«Sin letra» for someone who only reads: warning, no form", async () => {
  mount({ songs: [song(1, "Océanos")], write: false });
  const html = await render({ song: song(1, "x").id });
  expect(html).toContain("· sin letra");
  expect(html).toContain("A&amp;A tiene que cargarla.");
  expect(html).not.toContain("Cargar letra");
  expect(html).not.toContain('name="lyrics"');
});

it("la ficha de cada canción muestra letra, BPM, YouTube, Spotify e historial (7.3, tramo 1)", async () => {
  const used = song(1, "Cuán grande es Él");
  mount({
    songs: [
      {
        ...used,
        spotify_url: "https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT",
        youtube_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      },
    ],
    lyrics: { [used.id]: "Letra de la canción" },
    history: [
      {
        song_id: used.id,
        meeting_blocks: {
          revision_id: "r",
          meeting_revisions: {
            meeting_id: "90000000-0000-4000-8000-000000000001",
            local_date: "2026-10-04",
            published_at: "2026-10-01T10:00:00Z",
            meetings: { title: "Culto del domingo", date: "2026-10-04" },
          },
        },
      },
    ],
  });
  const lyricsHtml = await render({ song: used.id });
  expect(lyricsHtml).toContain("Cuán grande es Él");
  expect(lyricsHtml).toContain("Letra de la canción");
  const videoHtml = await render({ song: used.id, ficha: "video" });
  expect(videoHtml).toContain("YouTube");
  expect(videoHtml).toContain("Spotify");
  const historyHtml = await render({ song: used.id, ficha: "historial" });
  expect(historyHtml).toContain("Historial");
  expect(historyHtml).toContain("Culto del domingo");
  expect(historyHtml).toContain(
    'href="/cronograma/90000000-0000-4000-8000-000000000001/ver?volver=canciones"',
  );
});

it("la ficha tiene sus cuatro pestañas y el tono y el BPM van en «Acordes»", async () => {
  const cifrada = song(1, "Cuán grande es Él");
  mount({
    songs: [cifrada],
    bpm: { [cifrada.id]: 72 },
    chords: { [cifrada.id]: { chords: "# Intro\n[C] [G]", key: "C" } },
  });
  const html = await render({ song: cifrada.id });
  for (const tab of ["Letra", "Acordes", "Link", "Historial"])
    expect(html).toContain(`ficha=${tab.toLowerCase()}`);
  expect(html).toContain("Tono C · 72 BPM");
  expect(html).not.toContain("BPM: 72");
  // La etiqueta se dice una sola vez, arriba de la ficha.
  expect(html.match(/· Música( ·|<\/p>)/g)).toHaveLength(1);
});

it("la pestaña Acordes muestra el cifrado por secciones y lo edita con su tono", async () => {
  const cifrada = song(1, "Cuán grande es Él");
  mount({
    songs: [cifrada],
    chords: {
      [cifrada.id]: {
        chords: "# Intro\n[C] [G] [Am] [F]\n# Verso 1\n[C]Cuán grande es [G]Él",
        key: "C",
      },
    },
  });
  const html = await render({ song: cifrada.id, ficha: "acordes" });
  expect(html).toContain("Intro");
  expect(html).toContain("Verso 1");
  expect(html).toContain("[C] [G] [Am] [F]");
  expect(html).toContain("[C]Cuán grande es [G]Él");
  expect(html).toContain('name="chords"');
  expect(html).toContain('name="key"');
  expect(html).toContain('<option value="C" selected="">C</option>');
  expect(html).toContain("Editar acordes y BPM");
  // La edición queda plegada: el cifrado no se ve dos veces.
  expect(html).not.toMatch(/<details class="song-data" open/);
  // One «Guardar» for the tab, BPM included.
  const tab = html.slice(html.indexOf('data-ficha="acordes"'));
  const chords = tab.slice(0, tab.indexOf('data-ficha="link"'));
  expect(chords).toContain('name="bpm"');
  expect(chords.match(/>Guardar</g)).toHaveLength(1);
});

it("los acordes son de Música: quien no escribe no los ve ni tiene el formulario", async () => {
  const cifrada = song(1, "Cuán grande es Él");
  mount({ songs: [cifrada], write: false });
  const html = await render({ song: cifrada.id, ficha: "acordes" });
  expect(html).toContain("Los acordes son de A&amp;A.");
  expect(html).not.toContain('name="chords"');
  expect(html).not.toContain("Tono:");
});

const nextMeeting = (songIds: string[] = []) => ({
  id: "a0000000-0000-4000-8000-000000000001",
  title: "Reunión del domingo",
  date: "2026-12-06",
  version: 1,
  blockKey: "b0000000-0000-4000-8000-000000000001",
  songIds: new Set(songIds),
});

it("«Agregar a una reunión»: el destino se nombra una vez arriba y cada canción lleva un «+» con nombre completo", async () => {
  const a = song(1, "Cuán grande es Él");
  const b = song(2, "Sublime gracia");
  mount({ songs: [a, b] });
  m.next.mockResolvedValue(nextMeeting());
  const html = await render();
  expect(html.split("agrega a Reunión del domingo ·").length - 1).toBe(1);
  expect(html.indexOf("agrega a Reunión del domingo ·")).toBeLessThan(
    html.indexOf("song-list"),
  );
  for (const t of [a.title, b.title]) {
    const name = `Agregar “${t}” a Reunión del domingo`;
    expect(html).toContain(`aria-label="${name}"`);
    expect(html).toContain(`title="${name}"`);
  }
  expect(html.match(/class="[^"]*song-add-plus/g)).toHaveLength(2);
  expect(html).toContain(`name="songId" value="${a.id}"`);
  expect(html).toContain(`name="songId" value="${b.id}"`);
  expect(html).toContain("Agregar a otra reunión</a>");
});

it("si la canción ya está en esa reunión el botón dice que ya está y no se envía", async () => {
  const s = song(1, "Cuán grande es Él");
  mount({ songs: [s] });
  m.next.mockResolvedValue(nextMeeting([s.id]));
  const html = await render({ song: song(1, "x").id });
  expect(html).toContain("Ya está en Reunión del domingo");
  expect(html).not.toContain("Agregar “Cuán grande es Él” a");
});

it("sin permiso para escribir música, o sin reunión editable, no hay botón", async () => {
  const s = song(1, "Cuán grande es Él");
  mount({ songs: [s], write: false });
  m.next.mockResolvedValue(nextMeeting());
  const sinPermiso = await render();
  expect(sinPermiso).not.toContain("agrega a Reunión");
  expect(sinPermiso).not.toContain("song-add-plus");
  mount({ songs: [s] });
  m.next.mockResolvedValue(null);
  expect(await render()).not.toContain("agrega a Reunión");
});

it("shows the library to a team Responsable without general read access", async () => {
  mount({
    songs: [song(1, "Cuán grande es Él")],
    read: false,
    write: false,
    leads: true,
  });
  const html = await render();
  expect(html).toContain("Cuán grande es Él");
  expect(html).not.toContain(
    "Para Coordinación, Admin, Responsables, A&amp;A y Multimedia",
  );
});

it("keeps the notice for someone who leads no team", async () => {
  mount({ read: false, write: false });
  expect(await render()).toContain(
    "Para Coordinación, Admin, Responsables, A&amp;A y Multimedia",
  );
});

it("lets Multimedia add songs and lyrics, without chords or music actions", async () => {
  mount({
    songs: [song(1, "Cuán grande es Él")],
    read: false,
    write: false,
    leads: true,
    library: true,
  });
  const html = await render();
  expect(html).toContain("+ Agregar");
  expect(html).toContain("Cuán grande es Él");
  const sheet = await render({ song: song(1, "x").id });
  expect(sheet).toContain(">Guardar<");
  expect(m.next).not.toHaveBeenCalled();
  const chords = await render({ song: song(1, "x").id, ficha: "acordes" });
  expect(chords).not.toContain('name="chords"');
});

it("keeps the song's data and its removal on the song, for who edits meetings", async () => {
  mount({ songs: [song(1, "Cuán grande es Él")] });
  const html = await render({ song: song(1, "x").id });
  expect(html).toContain("Editar canción");
  expect(html).toContain("Eliminar canción");
  expect(html).not.toContain("Gestionar");
  // Removal follows the songs delete rule, not the right to edit meetings.
  mount({ songs: [song(1, "Cuán grande es Él")], canDelete: false });
  const noDelete = await render({ song: song(1, "x").id });
  expect(noDelete).toContain("Editar canción");
  expect(noDelete).not.toContain("Eliminar canción");
  mount({ songs: [song(1, "Cuán grande es Él")], edit: false, write: false });
  const reader = await render({ song: song(1, "x").id });
  expect(reader).not.toContain("Editar canción");
  expect(reader).not.toContain("Eliminar canción");
});

it("coordinar reuniones no alcanza para agregar ni editar canciones: la base lo rechaza", async () => {
  mount({
    songs: [song(1, "Cuán grande es Él")],
    write: false,
    library: false,
  });
  const html = await render({ song: song(1, "x").id });
  expect(html).not.toContain("+ Agregar");
  expect(html).not.toContain("Editar canción");
  expect(html).not.toContain("Guardar canción");
});

it("S7: Música edits title, artist, BPM and links of a song, but not its removal", async () => {
  mount({
    songs: [song(1, "Cuán grande es Él")],
    write: true,
    edit: false,
    canDelete: false,
  });
  const html = await render({ song: song(1, "x").id });
  expect(html).toContain("Editar canción");
  expect(html).toContain('aria-label="Título"');
  expect(html).toContain("Artista (opcional)");
  expect(html).toContain("BPM");
  expect(html).toContain("Spotify");
  expect(html).toContain("YouTube");
  expect(html).not.toContain("Eliminar canción");
});

it("who loads songs without being Música (Multimedia) fixes title, artist and tag only", async () => {
  mount({
    songs: [song(1, "Cuán grande es Él")],
    write: false,
    library: true,
    edit: false,
    canDelete: false,
  });
  const html = await render({ song: song(1, "x").id });
  expect(html).toContain('aria-label="Título"');
  expect(html).toContain('name="tag"');
  expect(html).not.toContain('name="bpm"');
  expect(html).not.toContain("Spotify");
  expect(html).not.toContain("Eliminar canción");
});

it("S7: who only reads the library gets no data form", async () => {
  mount({ songs: [song(1, "Cuán grande es Él")], write: false, edit: false });
  expect(await render({ song: song(1, "x").id })).not.toContain(
    "Datos de la canción",
  );
});

it("solo monta la ficha abierta y limita la lectura del historial", async () => {
  const songs = Array.from({ length: 15 }, (_, i) =>
    song(i + 1, "Canción " + (i + 1)),
  );
  mount({ songs });
  m.historyIds.mockClear();
  const list = await render({ page: "2", etiqueta: "music" });
  expect(list.match(/class="song-summary"/g)).toHaveLength(5);
  expect(list).not.toContain('class="song-open"');
  expect(list).not.toContain('name="lyrics"');
  expect(list).toMatch(
    /class="song-summary"[^>]*href="[^"]*etiqueta=music[^"]*page=2[^"]*ficha=letra/,
  );
  const detail = await render({ page: "2", song: songs[11].id });
  expect(detail.match(/class="song-open"/g)).toHaveLength(1);
  expect(detail.match(/name="lyrics"/g)).toHaveLength(1);
  // Una canción que no está en la página no abre nada ni pide su historial.
  m.historyIds.mockClear();
  await render({ page: "2", song: songs[0].id });
  expect(m.historyIds).not.toHaveBeenCalled();
  // La abierta trae todo junto: cambiar de pestaña ya no vuelve a pedir.
  await render({ page: "2", song: songs[11].id });
  expect(m.historyIds).toHaveBeenCalledExactlyOnceWith("song_id", [
    songs[11].id,
  ]);
});

// Plan UI/UX, tanda 6 (17/12/2026): chips «Sin letra N» y «Sin enlaces N», filas
// más bajas con lo que falta en gris y «usada el…» en la ficha.
const chips = (html: string) =>
  html.slice(
    html.indexOf('aria-label="Lo que falta"'),
    html.indexOf("song-count-row"),
  );

it("shows «Sin letra N» and «Sin enlaces N» chips with the numbers from the database", async () => {
  mount({ songs: [song(1, "Océanos")], gaps: { lyrics: 34, links: 12 } });
  const html = await render();
  const bar = chips(html);
  expect(bar).toMatch(/Sin letra <strong>34<\/strong>/);
  expect(bar).toMatch(/Sin enlaces <strong>12<\/strong>/);
  // Each chip is a shortcut to the filter that already exists.
  expect(bar).toContain("letra=sin");
  expect(bar).toContain("enlaces=sin");
  expect(bar).not.toContain("aria-current");
});

it("a chip turns the filter on and, when active, off again", async () => {
  mount({ songs: [song(1, "Océanos")], gaps: { lyrics: 3, links: 2 } });
  const anchors = (bar: string) =>
    [...bar.matchAll(/<a [^>]*>/g)].map((x) => x[0]);
  const on = anchors(chips(await render({ letra: "sin", q: "oc" })));
  const [letra, enlaces] = on;
  expect(letra).toContain('aria-current="page"');
  // The active «Sin letra» leads back to the list without it, keeping the search.
  expect(letra).not.toContain("letra=sin");
  expect(letra).toContain("q=oc");
  // The other chip adds its filter to the one already on.
  expect(enlaces).not.toContain("aria-current");
  expect(enlaces).toContain("enlaces=sin");
  expect(enlaces).toContain("letra=sin");
});

it("without the migration (no numbers) the chips are not drawn", async () => {
  mount({ songs: [song(1, "Océanos")] });
  expect(await render()).not.toContain('aria-label="Lo que falta"');
});

it("with nothing missing and no filter on, the chips are not drawn", async () => {
  mount({ songs: [song(1, "Océanos")], gaps: { lyrics: 0, links: 0 } });
  expect(await render()).not.toContain('aria-label="Lo que falta"');
});

it("«Sin enlaces» is sent to the search, kept in links and shown in the summary", async () => {
  mount({ songs: [song(1, "Océanos")], gaps: { lyrics: 1, links: 1 } });
  const html = await render({ enlaces: "sin" });
  const call = m.rpc.mock.calls.find((c) => c[0] === "search_song_library")!;
  expect(call[1]).toMatchObject({ p_links: "without" });
  expect(html).toContain("Sin enlaces");
  expect(html).toContain("Limpiar filtros");
  expect(html).toContain('name="enlaces"');
  await render({ enlaces: "raro" });
  const last = m.rpc.mock.calls
    .filter((c) => c[0] === "search_song_library")
    .at(-1)!;
  expect(last[1]).not.toHaveProperty("p_links");
});

it("the row is two lines: «artista · BPM · sin letra», no «usada» and no pill", async () => {
  const s = song(1, "Océanos");
  mount({
    songs: [s],
    bpm: { [s.id]: 72 },
    played: [{ song_id: s.id, last_played: "2026-12-16" }],
  });
  const full = await render();
  const html = full.slice(full.indexOf('<ul class="song-list">'));
  expect(html).toContain("Artista ficticio");
  expect(html).toContain("72 BPM");
  expect(html).toContain(" · sin letra");
  expect(html).not.toContain("usada");
  expect(html).not.toContain("nunca usada");
  expect(html).not.toContain("song-flags");
});

it("«usada el…» lives in the open song's ficha, and only that song asks for it", async () => {
  const s = song(1, "Océanos");
  mount({
    songs: [s],
    played: [{ song_id: s.id, last_played: "2026-12-16" }],
  });
  await render();
  expect(m.rpc.mock.calls.some((c) => c[0] === "song_last_played")).toBe(false);
  const open = await render({ song: s.id });
  expect(open).toMatch(/usada [^<]*16/);
  const call = m.rpc.mock.calls
    .filter((c) => c[0] === "song_last_played")
    .at(-1)!;
  expect(call[1]).toMatchObject({ p_ids: [s.id] });
});

it("a song in use: says where in a toast and leaves «+ Agregar» closed", async () => {
  mount({ songs: [song(1, "Camino")] });
  const html = await render({
    error: "uso",
    donde: "Domingo completo (27 dic)",
  });
  expect(html).toContain('data-flash-toast="No se eliminó: está en uso"');
  expect(html).toContain(
    'data-flash-detail="Está en Domingo completo (27 dic)."',
  );
  expect(html).not.toMatch(/<details class="panel add-song"[^>]*\bopen\b/);
  expect(html).not.toContain('role="alert"');
  // Without the places it still says what to do.
  expect(await render({ error: "uso" })).toContain(
    'data-flash-detail="Quitala primero de sus reuniones."',
  );
});

it("other refusals keep their notice and open «+ Agregar» with the form", async () => {
  mount({ songs: [song(1, "Camino")] });
  const html = await render({ error: "datos" });
  expect(html).toMatch(/<details class="panel add-song"[^>]*\bopen\b/);
  expect(html).toContain('role="alert"');
});

it("a song that was already there is not announced as added", async () => {
  mount({ songs: [song(1, "Camino")] });
  const html = await render({ ok: "ya-estaba" });
  expect(html).toContain('data-flash-toast="Esa canción ya estaba"');
  expect(html).toContain('data-flash-detail="No se agregó otra vez."');
  expect(html).not.toContain("Canción agregada");
});

it("after «＋» the notice names the meeting and offers «Deshacer»", async () => {
  const s = song(1, "Luz");
  mount({ songs: [s] });
  m.next.mockResolvedValue(nextMeeting([s.id]));
  const query = { ok: "agregada-reunion", reunion: nextMeeting().id };
  const html = await render({ ...query, agregada: s.id });
  expect(html).toContain('data-flash-toast="Agregada a «Reunión del domingo»"');
  expect(html).toContain(
    'data-flash-detail="Quedó en la primera actividad de música."',
  );
  expect(html).toContain('data-flash-undo="Deshacer"');
  // Already taken out, or another meeting is next now: nothing to undo.
  m.next.mockResolvedValue(nextMeeting([]));
  expect(await render({ ...query, agregada: s.id })).not.toContain(
    "data-flash-undo",
  );
  m.next.mockResolvedValue({ ...nextMeeting([s.id]), id: "otra" });
  const other = await render({ ...query, agregada: s.id });
  expect(other).not.toContain("data-flash-undo");
  expect(other).toContain('data-flash-toast="Agregada a la reunión"');
});
