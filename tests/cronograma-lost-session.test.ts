import { it, expect, vi } from "vitest";
const m = vi.hoisted(() => ({ context: vi.fn() }));
vi.mock("@/lib/editor/server", () => ({ editorContext: m.context }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
import {
  createMeeting,
  baseAnswerSummary,
} from "../src/app/(interno)/cronograma/actions";
import { saveBlockTemplate } from "../src/app/(interno)/cronograma/catalogos/actions";
import { saveCatalogItem } from "../src/app/(interno)/cronograma/contenidos/actions";

// CRONO-5: a session that expires mid-action must come back as a message.
const lost = () =>
  m.context.mockRejectedValue(new Error("Tu sesión venció. Ingresá de nuevo."));

it("crear reunión: sesión vencida → mensaje en el formulario", async () => {
  lost();
  const form = new FormData();
  form.set("title", "Reunión");
  form.set("date", "2029-11-04");
  form.set("startLocalTime", "10:00");
  await expect(createMeeting({ message: "" }, form)).resolves.toEqual({
    message: "Tu sesión venció. Ingresá de nuevo.",
  });
});

it("resumen de respuestas: sesión vencida → { ok: false }", async () => {
  lost();
  await expect(
    baseAnswerSummary("11111111-1111-4111-8111-111111111111", "2029-11-04"),
  ).resolves.toEqual({ ok: false });
});

it("plantilla de bloque: sesión vencida → { ok: false, message }", async () => {
  lost();
  await expect(
    saveBlockTemplate({ name: "Plantilla", block: {} }),
  ).resolves.toEqual({
    ok: false,
    message: "Tu sesión venció. Ingresá de nuevo para guardar.",
  });
});

it("catálogo de contenidos: sesión vencida → mensaje", async () => {
  lost();
  const form = new FormData();
  form.set("kind", "songs");
  form.set("title", "Canción");
  await expect(saveCatalogItem({ message: "" }, form)).resolves.toEqual({
    message: "Tu sesión venció. Ingresá de nuevo.",
  });
});
