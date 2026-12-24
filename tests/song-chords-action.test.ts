import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  RedirectType: { replace: "replace" },
  redirect: (url: string) => {
    throw new Error(url);
  },
}));
import { withCode } from "./helpers/db-error-variants";
import { errorText } from "@/lib/music/errors";
import { saveSongChords } from "@/app/(interno)/recursos/canciones-actions";

const song = "22222222-2222-4222-8222-222222222222";
const chart = "# Intro\n[C] [G]\n# Verso 1\n[C]Cuán grande es [G]Él";

// 7.4 · Guardar el cifrado de una canción desde su ficha: se guarda una sola
// vez para todas las reuniones y con el tono en que está escrito.

const form = (values: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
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

it("guarda el cifrado con su tono y vuelve a la pestaña Acordes de esa canción", async () => {
  await expect(
    saveSongChords(form({ songId: song, chords: `  ${chart}  `, key: "C" })),
  ).rejects.toThrow(
    `/recursos?tab=canciones&song=${song}&ok=cifrado&ficha=acordes`,
  );
  expect(m.rpc).toHaveBeenCalledWith("save_song_chords", {
    p_org: "org",
    p_song: song,
    p_chords: chart,
    p_key: "C",
  });
});

it("un tono que no existe no llega a la base", async () => {
  await expect(
    saveSongChords(form({ songId: song, chords: chart, key: "H" })),
  ).resolves.toEqual({ message: errorText.tono });
  expect(m.rpc).not.toHaveBeenCalled();
});

it("un cifrado vacío se rechaza antes de guardar", async () => {
  await expect(
    saveSongChords(form({ songId: song, chords: "   ", key: "C" })),
  ).resolves.toEqual({ message: errorText.cifrado });
  expect(m.rpc).not.toHaveBeenCalled();
});

it("traduce el rechazo de la base: formato del cifrado, tono y permiso", async () => {
  for (const [message, code] of [
    ["Invalid chords", "cifrado"],
    ["Invalid key", "tono"],
    ["Forbidden", "permiso"],
    ["Invalid song", "datos"],
  ] as const) {
    m.rpc.mockResolvedValue({ error: withCode(message) });
    await expect(
      saveSongChords(form({ songId: song, chords: chart, key: "C" })),
    ).resolves.toEqual({ message: errorText[code] });
  }
});

it("quien no tiene sesión vuelve a ingresar", async () => {
  m.access.mockResolvedValue({ state: "signed-out" });
  await expect(
    saveSongChords(form({ songId: song, chords: chart, key: "C" })),
  ).rejects.toThrow("/ingresar");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("vuelve con la búsqueda y la página, así la ficha se reabre donde estaba", async () => {
  await expect(
    saveSongChords(
      form({
        songId: song,
        chords: chart,
        key: "C",
        keep_q: "grande",
        keep_page: "3",
      }),
    ),
  ).rejects.toThrow(
    `/recursos?tab=canciones&q=grande&page=3&song=${song}&ok=cifrado&ficha=acordes`,
  );
});
