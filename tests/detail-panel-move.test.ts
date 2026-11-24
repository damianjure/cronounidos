import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

// There is no DOM in this suite, so the wiring is pinned on the source.
it("the activity detail menu does not reorder: moving is by drag handle only", () => {
  const panel = read("src/components/editor/detail-panel.tsx");
  expect(panel).not.toContain("moveBlock");
  expect(panel).not.toMatch(/>\s*(Subir|Bajar)\s*</);
});

it("every «more actions» trigger uses the vertical three dots", () => {
  for (const path of [
    "src/components/overflow-menu.tsx",
    "src/components/live/live-actions-menu.tsx",
    "src/components/editor/meeting-editor.tsx",
    "src/components/editor/detail-panel.tsx",
    "src/components/shell.tsx",
  ]) {
    const source = read(path);
    expect(source, path).toContain("EllipsisVertical");
    expect(source, path).not.toMatch(/<Ellipsis[ \/]/);
    expect(source, path).not.toContain("⋯");
  }
});
