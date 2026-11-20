import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

// There is no DOM in this suite, so the wiring is pinned on the source.
it("the activity detail menu offers Subir and Bajar, disabled at the ends", () => {
  const panel = read("src/components/editor/detail-panel.tsx");
  expect(panel).toContain("aria-label={`Mover ${active.name} arriba`}");
  expect(panel).toContain("aria-label={`Mover ${active.name} abajo`}");
  expect(panel).toMatch(/onClick=\{\(\) => moveBlock\(-1\)\}/);
  expect(panel).toMatch(/onClick=\{\(\) => moveBlock\(1\)\}/);
  expect(panel).toMatch(/blockIndex <= 0/);
  expect(panel).toMatch(/blockIndex >= blockCount - 1/);
  expect(panel).toMatch(/>\s*Subir\s*</);
  expect(panel).toMatch(/>\s*Bajar\s*</);
});

it("the editor hands the open block's move to the detail panel", () => {
  const editor = read("src/components/editor/meeting-editor.tsx");
  expect(editor).toMatch(
    /moveBlock=\{\(offset\) => \{\s*if \(active\) void move\(active\.clientKey, offset\);/,
  );
});

it("every «more actions» trigger uses the vertical three dots", () => {
  for (const path of [
    "src/components/overflow-menu.tsx",
    "src/components/live/live-console.tsx",
    "src/components/editor/meeting-editor.tsx",
    "src/components/editor/detail-panel.tsx",
  ]) {
    const source = read(path);
    expect(source, path).toContain("EllipsisVertical");
    expect(source, path).not.toMatch(/<Ellipsis[ \/]/);
    expect(source, path).not.toContain("⋯");
  }
});
