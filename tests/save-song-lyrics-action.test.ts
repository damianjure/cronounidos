import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  redirect: vi.fn((to: string) => {
    throw new Error(`redirect:${to}`);
  }),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  redirect: m.redirect,
  RedirectType: { replace: "replace" },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
import { errorText } from "../src/lib/music/errors";
import { saveSongLyrics } from "../src/app/(interno)/canciones/actions";

const SONG = "40000000-0000-4000-8000-000000000001";
const form = (lyrics: string, songId = SONG) => {
  const f = new FormData();
  f.set("songId", songId);
  f.set("lyrics", lyrics);
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ error: null });
});

it("saves the lyrics through save_song_lyrics", async () => {
  await expect(saveSongLyrics(form("  Señor, mi Dios  "))).rejects.toThrow(
    `redirect:/recursos?tab=canciones&song=${SONG}&ficha=letra&ok=letra`,
  );
  expect(m.rpc).toHaveBeenCalledWith("save_song_lyrics", {
    p_org: "org",
    p_song: SONG,
    p_lyrics: "Señor, mi Dios",
  });
});

it("brings the search and page back so the ficha reopens, dropping «Sin letra» and unknown keys", async () => {
  const f = form("Letra nueva");
  f.set("keep_q", "Camino");
  f.set("keep_page", "3");
  f.set("keep_letra", "sin");
  f.set("keep_evil", "x");
  await expect(saveSongLyrics(f)).rejects.toThrow(
    `redirect:/recursos?tab=canciones&q=Camino&page=3&song=${SONG}&ficha=letra&ok=letra`,
  );
});

it.each([["   "], ["a".repeat(20001)]])(
  "rejects empty or over-long lyrics without calling the database",
  async (text) => {
    await expect(saveSongLyrics(form(text))).resolves.toEqual({
      message: errorText.letra,
    });
    expect(m.redirect).not.toHaveBeenCalled();
    expect(m.rpc).not.toHaveBeenCalled();
  },
);

it("accepts exactly 20000 characters", async () => {
  await expect(saveSongLyrics(form("a".repeat(20000)))).rejects.toThrow(
    "ok=letra",
  );
});

it("maps a refusal from a non-music writer to «permiso»", async () => {
  m.rpc.mockResolvedValue({ error: { code: "42501", message: "Forbidden" } });
  await expect(saveSongLyrics(form("Letra"))).resolves.toEqual({
    message: errorText.permiso,
  });
  expect(m.redirect).not.toHaveBeenCalled();
});

it("replaces the entry, so closing the sheet returns to the list", async () => {
  await expect(saveSongLyrics(form("Verso"))).rejects.toThrow("redirect:");
  expect(m.redirect).toHaveBeenLastCalledWith(
    expect.stringContaining("ok=letra"),
    "replace",
  );
});

const MEETING = "11111111-1111-4111-8111-111111111111";
it("saved from the setlist, it goes back there; refused, the form keeps what was written", async () => {
  const f = form("Verso");
  f.set("meetingId", MEETING);
  await expect(saveSongLyrics(f)).rejects.toThrow(
    `redirect:/repertorio/${MEETING}?ok=letra#resumen-alabanza`,
  );
  m.rpc.mockResolvedValue({ error: { code: "42501", message: "Forbidden" } });
  await expect(saveSongLyrics(f)).resolves.toEqual({
    message: errorText.permiso,
  });
});

it("ignores a meeting that is not an id", async () => {
  const f = form("Verso");
  f.set("meetingId", "//evil.example");
  await expect(saveSongLyrics(f)).rejects.toThrow("redirect:/recursos?");
});
