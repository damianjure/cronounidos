import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");
const css = read("src/app/globals.css");
const menu = () => read("src/components/editor/block-move-menu.tsx");
const row = () => read("src/components/editor/sortable-block.tsx");

it("the move menu is a data-menu <details> that keeps the two labels and the edge limits", () => {
  const src = menu();
  expect(src).toMatch(
    /<details[^>]*className="[^"]*block-move-menu[^"]*"[^>]*data-menu/s,
  );
  expect(src).toContain("Mover ${name} arriba");
  expect(src).toContain("Mover ${name} abajo");
  expect(src).toContain("disabled={index === 0}");
  expect(src).toContain("disabled={index === count - 1}");
  expect(src).toContain("move(-1,");
  expect(src).toContain("move(1,");
});
it("the row no longer paints the arrows: only the drag handle and the menu", () => {
  const src = row();
  expect(src).not.toContain("move-actions");
  expect(src).not.toContain("<ArrowUp");
  expect(src).not.toContain("<ArrowDown");
  expect(src).toContain("<BlockMoveMenu");
  expect(src).toContain("Arrastrar ${block.name}");
});
it("no stylesheet rule still targets the removed .move-actions row", () => {
  expect(css).not.toContain(".move-actions");
  expect(css).toMatch(/\.block-move-menu\b/);
});
