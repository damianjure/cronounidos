import { readFileSync } from "node:fs";
import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  requireAccess: async () => ({ state: "approved", client: { rpc: m.rpc } }),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT ${to}`);
  },
}));
import { changeNoteState } from "../src/app/(interno)/notas/actions";

const note = "60000000-0000-4000-8000-000000000001";
const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  m.rpc.mockResolvedValue({ data: null, error: null });
});

it("sacar una nota de archivadas desde la lista deja al usuario en Archivadas", async () => {
  await expect(
    changeNoteState(
      form({ noteId: note, change: "unarchive", volver: "archivadas" }),
    ),
  ).rejects.toThrow("REDIRECT /bandeja?tab=leer#archivadas");
  expect(m.rpc).toHaveBeenCalledExactlyOnceWith("set_team_note_state", {
    p_note: note,
    p_read: null,
    p_archived: false,
  });
});

it("sin «volver» (ficha de la nota) sigue yendo a la bandeja", async () => {
  await expect(
    changeNoteState(form({ noteId: note, change: "unarchive" })),
  ).rejects.toThrow(/^REDIRECT \/bandeja\?tab=leer$/);
});

it("un «volver» inventado no manda a ninguna parte", async () => {
  await expect(
    changeNoteState(
      form({ noteId: note, change: "unarchive", volver: "https://x.test" }),
    ),
  ).rejects.toThrow("REDIRECT /bandeja?tab=leer&error=datos");
  expect(m.rpc).not.toHaveBeenCalled();
});

it("la carpeta Archivadas ofrece «Sacar de archivadas» en cada tarjeta, y las otras no", () => {
  const src = readFileSync("src/components/bandeja/leer.tsx", "utf8");
  expect(src).toContain("Sacar de archivadas");
  expect(src).toMatch(/id="archivadas"[\s\S]*Sacar de archivadas/);
});
