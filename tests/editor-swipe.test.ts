import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { swipeReveal } from "@/lib/editor/swipe";

it("a clear leftward horizontal swipe reveals «Eliminar»", () => {
  expect(swipeReveal(-80, 5)).toBe("reveal");
});
it("a rightward swipe hides it again", () => {
  expect(swipeReveal(80, 5)).toBe("hide");
});
it("short or mostly vertical movement does nothing (scroll, taps)", () => {
  expect(swipeReveal(-20, 0)).toBe("none");
  expect(swipeReveal(-60, 70)).toBe("none");
  expect(swipeReveal(0, 0)).toBe("none");
});
it("the gesture only reveals: the row keeps drag handle, arrows and a «Eliminar» button that asks the editor", () => {
  const row = readFileSync("src/components/editor/sortable-block.tsx", "utf8");
  expect(row).toContain("Arrastrar ${block.name}");
  expect(row).toContain("Mover ${block.name} arriba");
  expect(row).toContain("swipeReveal");
  // Deleting goes through onDelete (the editor confirms when there is content).
  expect(row).toMatch(
    /onClick=\{\(\) => \{\s*setRevealed\(false\);\s*onDelete\?\.\(\);/,
  );
});
it("the activity menu also offers «Eliminar», through the same confirmation", () => {
  // EDIT-14: el menú vive en detail-panel.tsx; el diálogo, en el raíz.
  const panel = readFileSync("src/components/editor/detail-panel.tsx", "utf8");
  const editor = readFileSync(
    "src/components/editor/meeting-editor.tsx",
    "utf8",
  );
  expect(panel).toContain("requestDelete(active.clientKey)");
  expect(editor).toContain('confirmLabel: "Eliminar"');
  expect(editor).toContain("Agregar aquí");
});
