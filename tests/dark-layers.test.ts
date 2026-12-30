import { readFileSync } from "node:fs";
import { expect, it, test } from "vitest";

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

// The library ships `[data-sonner-toast][data-styled='true'] [data-description]`
// and loads after the app: with the same weight it wins and the second line is
// dark grey on black.
it("the notice's own colours outweigh the ones the library ships", () => {
  const library = readFileSync("node_modules/sonner/dist/styles.css", "utf8");
  const weight = (selector: string) => (selector.match(/\[/g) ?? []).length;
  for (const part of ["data-description", "data-button"]) {
    const ends = new RegExp(`^(\\[data-sonner[^{\\n]*\\[${part}\\]) \\{`, "gm");
    const own = [...css.matchAll(ends)].map((m) => weight(m[1]));
    const theirs = [...library.matchAll(ends)].map((m) => weight(m[1]));
    expect(own.length, part).toBeGreaterThan(0);
    expect(theirs.length, part).toBeGreaterThan(0);
    expect(Math.min(...own), part).toBeGreaterThan(Math.max(...theirs));
  }
});
