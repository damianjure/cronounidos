import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/app/styles/21-tinta.css", "utf8");

// Menus and dialogs are dark in the light theme too. Without a color of their
// own, plain links inside them inherit the page's black text.
test("every dark layer sets its own text color", () => {
  const rule = css
    .split("\n")
    .find((line) =>
      line.includes(".overflow-menu-panel, .schedule-filter-sheet) {"),
    );
  for (const layer of [
    ".detail-sheet",
    ".block-picker",
    ".confirm-dialog",
    ".menu-content",
    ".overflow-menu-panel",
  ])
    expect(rule).toContain(layer);
  expect(rule).toMatch(/\{ color: var\(--text\);/);
});
