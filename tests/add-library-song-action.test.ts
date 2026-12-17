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
