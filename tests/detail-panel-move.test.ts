import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

// There is no DOM in this suite, so the wiring is pinned on the source.
it("the activity detail moves a block with Subir / Bajar from its «···» menu and keeps «Cancelar» from undoing it", () => {
  const panel = read("src/components/editor/detail-panel.tsx");
  // Plan UI/UX 17/12/2026 (tanda 5): no longer a row of its own above the tabs.
  expect(panel).not.toContain("block-detail-move");
  expect(panel.indexOf("Subir")).toBeGreaterThan(
    panel.indexOf("block-menu-panel"),
  );
  expect(panel.indexOf("Subir")).toBeLessThan(
    panel.indexOf("Duplicar actividad"),
  );
  expect(panel).toMatch(/>\s*Subir\s*</);
  expect(panel).toMatch(/>\s*Bajar\s*</);
  const editor = read("src/components/editor/meeting-editor.tsx");
  expect(editor).toMatch(/onMove/);
  expect(editor).toMatch(/editBefore\.current\s*=\s*null/);
});

it("every «more actions» trigger uses the shared three-line icon, never the dots", () => {
  for (const path of [
    "src/components/overflow-menu.tsx",
    "src/components/live/live-actions-menu.tsx",
    "src/components/editor/meeting-editor.tsx",
    "src/components/editor/detail-panel.tsx",
    "src/components/shell.tsx",
  ]) {
    const source = read(path);
    expect(source, path).toContain("MenuIcon");
    expect(source, path).not.toMatch(/<Ellipsis[ \/]/);
    expect(source, path).not.toContain("EllipsisVertical");
    expect(source, path).not.toContain("⋯");
  }
});
