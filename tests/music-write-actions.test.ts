import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import { removeSong } from "@/app/(interno)/repertorio/[id]/actions";
import { markPrepared } from "@/app/(interno)/material/[id]/actions";
const meeting = "11111111-1111-4111-8111-111111111111";
const song = "22222222-2222-4222-8222-222222222222";
function form(version: string | null, confirmed = true) {
  const f = new FormData();
  if (confirmed) f.set("confirmed", "1");
  f.set("meetingId", meeting);
  f.set("songId", song);
  if (version !== null) f.set("expectedVersion", version);
  return f;
}
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockImplementation(async (fn: string) =>
    fn === "get_repertoire"
      ? {
          error: null,
          data: {
            scope: "music",
            version: 2,
            locked: false,
            canWrite: true,
            canShare: true,
            blocks: [],
            items: [],
          },
        }
      : { error: null },
  );
});
it("refuses to remove a song without the confirmation", async () => {
  await expect(removeSong(form("2", false))).rejects.toThrow(
    "?error=confirmar",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
it.each(["1", null])(
  "does not silently refresh the version of a stale form (%s)",
  async (version) => {
    await expect(removeSong(form(version))).rejects.toThrow("?error=conflicto");
    expect(m.rpc).toHaveBeenCalledTimes(1);
  },
);
it("passes the rendered version to the database for a second concurrency check", async () => {
  await expect(removeSong(form("2"))).rejects.toThrow("?ok=quitada");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_repertoire",
    expect.objectContaining({ p_expected_version: 2 }),
  );
});

it("sends the exact displayed material fingerprint", async () => {
  const f = form(null);
  f.set("blockKey", song);
  f.set("contentVersion", "a".repeat(32));
  await expect(markPrepared(f)).rejects.toThrow("?ok=preparado");
  expect(m.rpc).toHaveBeenCalledWith("mark_material_prepared", {
    p_meeting: meeting,
    p_block: song,
    p_expected_content: "a".repeat(32),
  });
});
it("does not mark prepared if the content version is missing", async () => {
  const f = form(null);
  f.set("blockKey", song);
  await expect(markPrepared(f)).rejects.toThrow("?error=datos");
  expect(m.rpc).not.toHaveBeenCalled();
});

// V2 E20 T9 (S8) y plan «bajar toques», tanda 1: agregar canciones sin salir de
// la hoja. La acción devuelve el resultado en lugar de redirigir.
import {
  addSetlistSong,
  dropSetlistSong,
  searchSetlistSongs,
} from "@/app/(interno)/repertorio/[id]/actions";
const block = "33333333-3333-4333-8333-333333333333";
const created = "44444444-4444-4444-8444-444444444444";
const base = { meetingId: meeting, expectedVersion: 2, blockKey: block };
const fresh = { ...base, title: "Canción nueva", tag: "music" as const };
const item = (lyrics: string | null) => ({
  songId: created,
  title: "x",
  blockKey: block,
  position: 0,
  lyrics,
});
/** A small in-memory setlist: `library` is the song's text in the library. */
function setlist({
  library = null as string | null,
  inside = false,
  initialVersion = 2,
  savedVersion = undefined as number | undefined,
  failReadAfterSave = false,
  saveError = null as { message: string } | null,
  lyricsError = null as { message: string } | null,
} = {}) {
  let there = inside;
  let version = initialVersion;
  const nextVersion = savedVersion ?? initialVersion + 1;
  m.rpc.mockImplementation(
    async (fn: string, args: Record<string, unknown>) => {
      if (fn === "add_library_song") return { data: created, error: null };
      if (fn === "save_repertoire_with_version") {
        if (saveError) return { error: saveError };
        there = (args.p_items as unknown[]).length > 0;
        version = nextVersion;
        return { data: version, error: null };
      }
      if (fn === "save_song_lyrics") return { error: lyricsError };
      if (failReadAfterSave && version === nextVersion) return { data: null };
      return {
        error: null,
        data: {
          scope: "music",
          version,
          locked: false,
          canWrite: true,
          canShare: true,
          blocks: [],
          items: there ? [item(library)] : [],
        },
      };
    },
  );
}
const called = () => m.rpc.mock.calls.map(([fn]) => fn);

it("agrega una canción de la biblioteca y devuelve la versión nueva, sin redirigir", async () => {
  setlist({ library: "Verso" });
  await expect(addSetlistSong({ ...base, songId: created })).resolves.toEqual({
    ok: true,
    songId: created,
    version: 3,
    lyrics: "has",
  });
  expect(called()).not.toContain("add_library_song");
  expect(m.rpc).toHaveBeenCalledWith(
    "save_repertoire_with_version",
    expect.objectContaining({
      p_items: [{ songId: created, blockKey: block }],
      p_expected_version: 2,
    }),
  );
});
it("avisa sin impedir cuando la canción agregada no tiene letra", async () => {
  setlist();
  await expect(
    addSetlistSong({ ...base, songId: created }),
  ).resolves.toMatchObject({ ok: true, lyrics: "none" });
});
it("si se guardó en la biblioteca pero falló agregarla, lo dice", async () => {
  setlist({ saveError: { message: "boom" } });
  await expect(addSetlistSong({ ...fresh, lyrics: "Verso" })).resolves.toEqual({
    ok: false,
    error: "parcial",
  });
  expect(called()).not.toContain("save_song_lyrics");
});
it("avisa si la canción ya está en el setlist, sin agregarla otra vez", async () => {
  setlist({ inside: true });
  await expect(addSetlistSong({ ...base, songId: created })).resolves.toEqual({
    ok: false,
    error: "repetida",
  });
  expect(called()).not.toContain("save_repertoire_with_version");
});
it("no agrega con una versión vieja", async () => {
  setlist();
  await expect(
    addSetlistSong({ ...base, expectedVersion: 1, songId: created }),
  ).resolves.toEqual({ ok: false, error: "conflicto" });
  expect(called()).toEqual(["get_repertoire"]);
});
it("guarda la letra de una canción nueva en el mismo paso", async () => {
  setlist();
  await expect(
    addSetlistSong({ ...fresh, lyrics: "  Verso uno  " }),
  ).resolves.toMatchObject({ ok: true, lyrics: "saved" });
  expect(m.rpc).toHaveBeenCalledWith("save_song_lyrics", {
    p_org: "org",
    p_song: created,
    p_lyrics: "Verso uno",
  });
});
it("no pisa la letra de una canción que ya estaba en la biblioteca", async () => {
  setlist({ library: "Letra corregida por Música" });
  await expect(
    addSetlistSong({ ...fresh, lyrics: "Otra letra" }),
  ).resolves.toMatchObject({ ok: true, lyrics: "kept" });
  expect(called()).not.toContain("save_song_lyrics");
});
it("si falla la letra, la canción queda agregada y reintentar guarda solo la letra", async () => {
  setlist({ lyricsError: { message: "boom" } });
  await expect(
    addSetlistSong({ ...fresh, lyrics: "Verso" }),
  ).resolves.toMatchObject({ ok: true, lyrics: "failed" });
  vi.clearAllMocks();
  setlist({ inside: true });
  await expect(
    addSetlistSong({ ...fresh, lyrics: "Verso" }),
  ).resolves.toMatchObject({ ok: true, lyrics: "saved" });
  expect(called()).not.toContain("save_repertoire_with_version");
});
it("rechaza datos incompletos o una letra demasiado larga sin tocar la base", async () => {
  await expect(addSetlistSong(base)).resolves.toEqual({
    ok: false,
    error: "datos",
  });
  await expect(
    addSetlistSong({ ...fresh, lyrics: "a".repeat(20001) }),
  ).resolves.toEqual({ ok: false, error: "letra" });
  expect(m.rpc).not.toHaveBeenCalled();
});
it("quita la canción recién agregada y conserva la guarda de versión", async () => {
  setlist({ inside: true });
  await expect(
    dropSetlistSong({
      meetingId: meeting,
      expectedVersion: 2,
      songId: created,
    }),
  ).resolves.toEqual({ ok: true, version: 3 });
  await expect(
    dropSetlistSong({
      meetingId: meeting,
      expectedVersion: 2,
      songId: created,
    }),
  ).resolves.toEqual({ ok: false, error: "conflicto" });
});
it("al adoptar el setlist devuelve la versión guardada aunque falle la lectura de letra", async () => {
  const initialVersion = 1_200_000_000;
  setlist({ initialVersion, savedVersion: 1, failReadAfterSave: true });
  await expect(
    addSetlistSong({
      ...base,
      expectedVersion: initialVersion,
      songId: created,
    }),
  ).resolves.toMatchObject({ ok: true, version: 1 });
});

it("quitar devuelve un token guardado que puede ser menor que el anterior", async () => {
  const initialVersion = 1_200_000_000;
  setlist({ inside: true, initialVersion, savedVersion: 1 });
  await expect(
    dropSetlistSong({
      meetingId: meeting,
      songId: created,
      expectedVersion: initialVersion,
    }),
  ).resolves.toEqual({ ok: true, version: 1 });
});

it("busca en la biblioteca y no confunde un fallo con «no está»", async () => {
  const row = { id: created, title: "Roca", artist: null, area_tag: "music" };
  m.rpc.mockResolvedValue({ data: [row], error: null });
  await expect(searchSetlistSongs(" roca ")).resolves.toEqual([row]);
  expect(m.rpc).toHaveBeenCalledWith("suggest_library_songs", {
    p_org: "org",
    p_query: "roca",
  });
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  await expect(searchSetlistSongs("roca")).resolves.toBeNull();
});

// V2 E20 T7: marcas de revisión de letra de Multimedia.
import { markLyricsReviewed } from "@/app/(interno)/material/[id]/actions";
function reviewForm(via: string) {
  const f = new FormData();
  f.set("meetingId", meeting);
  f.set("songId", song);
  f.set("via", via);
  return f;
}
it.each([
  ["reviewed", "?ok=letra-revisada"],
  ["propresenter", "?ok=letra-propresenter"],
])("«%s» llama a la base con la marca elegida", async (via, url) => {
  await expect(markLyricsReviewed(reviewForm(via))).rejects.toThrow(url);
  expect(m.rpc).toHaveBeenCalledWith("mark_lyrics_reviewed", {
    p_meeting: meeting,
    p_song: song,
    p_via: via,
  });
});
it("no ofrece «no requiere actualización»", async () => {
  await expect(markLyricsReviewed(reviewForm("not_required"))).rejects.toThrow(
    "?error=datos",
  );
  expect(m.rpc).not.toHaveBeenCalled();
});
