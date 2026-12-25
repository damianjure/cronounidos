import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { blockPresentation } from "../src/lib/editor/presentation";

// Audit 2026-11-03 (M5): modals lacked aria-modal, closed in two different
// ways, and six of nine block types shared one icon.
const read = (path: string) => readFileSync(path, "utf8");

it("every modal dialog declares aria-modal", () => {
  for (const file of [
    "src/components/ui/detail-sheet.tsx",
    "src/components/editor/block-picker.tsx",
    "src/components/live/live-stage-view.tsx",
  ]) {
    expect(read(file), file).toContain('aria-modal="true"');
  }
});

it("the block picker closes with the same ✕ icon button as the detail sheet", () => {
  const picker = read("src/components/editor/block-picker.tsx");
  expect(picker).toMatch(/aria-label="Cerrar"[\s\S]*?<X size=\{20\}/);
  expect(picker).not.toMatch(/variant="ghost"[^>]*>\s*Cancelar/);
});

it("seeded block types get distinct presentation kinds", () => {
  const names = [
    "Prueba de sonido",
    "Intercesión",
    "Alabanza y Adoración",
    "Ofrendas",
    "Bienvenida",
    "Anuncios",
    "Mensaje",
    "Cierre",
  ];
  const kinds = names.map((name) => blockPresentation(name).kind);
  expect(new Set(kinds).size).toBe(names.length);
  expect(blockPresentation("Actividad personalizada").kind).toBe("activity");
});
