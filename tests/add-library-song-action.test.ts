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
import { addLibrarySong } from "../src/app/(interno)/canciones/actions";

const SONG = "40000000-0000-4000-8000-000000000001";
const form = (title: string) => {
  const f = new FormData();
  f.set("title", title);
  f.set("tag", "music");
  return f;
};
beforeEach(() => {
  vi.clearAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockResolvedValue({ data: SONG, error: null });
});

it("opens the new song's ficha on Letra, found by its title", async () => {
  await expect(addLibrarySong(form("Santo Espíritu"))).rejects.toThrow(
    `redirect:/recursos?tab=canciones&q=Santo+Esp%C3%ADritu&song=${SONG}&ficha=letra&ok=agregada`,
  );
});

it("falls back to the list when the database does not return an id", async () => {
  m.rpc.mockResolvedValue({ data: null, error: null });
  await expect(addLibrarySong(form("Hosanna"))).rejects.toThrow(
    "redirect:/canciones?ok=agregada",
  );
});

it("keeps the error redirect when the database refuses", async () => {
  m.rpc.mockResolvedValue({
    data: null,
    error: { code: "42501", message: "Forbidden" },
  });
  await expect(addLibrarySong(form("Hosanna"))).rejects.toThrow(
    "redirect:/canciones?error=permiso",
  );
});

it("says the song was already there when the database returns an existing one", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "suggest_library_songs"
      ? { data: [{ id: SONG, title: "Santo Espíritu" }], error: null }
      : { data: SONG, error: null },
  );
  await expect(addLibrarySong(form("santo espiritu"))).rejects.toThrow(
    `song=${SONG}&ficha=letra&ok=ya-estaba`,
  );
  // Asked before adding: afterwards the new song would be on the list too.
  expect(m.rpc.mock.calls.map(([name]) => name)).toEqual([
    "suggest_library_songs",
    "add_library_song",
  ]);
  expect(m.rpc).toHaveBeenCalledWith("suggest_library_songs", {
    p_org: "org",
    p_query: "santo espiritu",
  });
});

it("a namesake by another artist does not hide that the song was added", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "suggest_library_songs"
      ? {
          data: [
            { id: "40000000-0000-4000-8000-000000000009", title: "Santo" },
          ],
          error: null,
        }
      : { data: SONG, error: null },
  );
  await expect(addLibrarySong(form("Santo"))).rejects.toThrow("ok=agregada");
});
