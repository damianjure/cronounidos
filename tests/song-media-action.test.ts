import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  requireAccess: m.access,
}));
vi.mock("@/lib/editor/server", () => ({ editorContext: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Error(`redirect:${url}`);
  }),
}));
import { saveSongMedia } from "../src/app/(interno)/cronograma/contenidos/actions";

const SONG = "40000000-0000-4000-8000-000000000001";
const form = (extra: Record<string, string> = {}) => {
  const f = new FormData();
  f.set("id", SONG);
  for (const [k, v] of Object.entries(extra)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: null, error: null });
});

it("S7: Música saves only BPM and links through its own function", async () => {
  const result = await saveSongMedia(
    { message: "" },
    form({
      bpm: "72",
      spotifyUrl: "https://open.spotify.com/track/1234567890123456789012",
      youtubeUrl: "https://www.youtube.com/watch?v=abcdefghijk",
    }),
  );
  expect(result).toMatchObject({ ok: true });
  expect(m.rpc).toHaveBeenCalledWith("update_song_media", {
    p_song: SONG,
    p_bpm: 72,
    p_spotify: "https://open.spotify.com/track/1234567890123456789012",
    p_youtube: "https://www.youtube.com/watch?v=abcdefghijk",
  });
});

it("S7: empty fields clear the value and a bad link stays on the field", async () => {
  await saveSongMedia({ message: "" }, form());
  expect(m.rpc).toHaveBeenCalledWith("update_song_media", {
    p_song: SONG,
    p_bpm: null,
    p_spotify: null,
    p_youtube: null,
  });
  m.rpc.mockClear();
  const bad = await saveSongMedia(
    { message: "" },
    form({ spotifyUrl: "https://example.invalid/x" }),
  );
  expect(bad.fieldErrors).toMatchObject({ spotifyUrl: expect.any(String) });
  expect(m.rpc).not.toHaveBeenCalled();
});

it("S7: a refusal from the database is a message, not a crash", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  const result = await saveSongMedia({ message: "" }, form({ bpm: "80" }));
  expect(result.ok).toBeUndefined();
  expect(result.message).toContain("permiso");
});
