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
import { saveSongDetails } from "../src/app/(interno)/cronograma/contenidos/actions";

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

it("saves title and artist through its own function and refreshes the library", async () => {
  const result = await saveSongDetails(
    { message: "" },
    form({ title: "  Grande es Dios ", artist: "Marcos Witt" }),
  );
  expect(result).toMatchObject({ ok: true });
  expect(m.rpc).toHaveBeenCalledWith("update_song_details", {
    p_song: SONG,
    p_title: "Grande es Dios",
    p_artist: "Marcos Witt",
  });
  expect(m.revalidate).toHaveBeenCalledWith("/canciones");
});

it("an empty artist clears it; an empty or long title stays on the field", async () => {
  await saveSongDetails({ message: "" }, form({ title: "Título", artist: "" }));
  expect(m.rpc).toHaveBeenCalledWith("update_song_details", {
    p_song: SONG,
    p_title: "Título",
    p_artist: null,
  });
  m.rpc.mockClear();
  for (const title of ["", "x".repeat(201)]) {
    const bad = await saveSongDetails({ message: "" }, form({ title }));
    expect(bad.fieldErrors).toMatchObject({ title: expect.any(String) });
  }
  expect(m.rpc).not.toHaveBeenCalled();
});

it("tells a duplicate and a missing permission apart from a failed save", async () => {
  m.rpc.mockResolvedValueOnce({
    data: null,
    error: { code: "CU418", message: "Duplicate song" },
  });
  expect(
    await saveSongDetails({ message: "" }, form({ title: "T" })),
  ).toMatchObject({ message: expect.stringMatching(/ya hay una canción/i) });
  m.rpc.mockResolvedValueOnce({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  expect(
    await saveSongDetails({ message: "" }, form({ title: "T" })),
  ).toMatchObject({ message: expect.stringMatching(/permiso/i) });
});
