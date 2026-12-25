import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { moveAnnouncement } from "@/components/editor/block-move-menu";
import { readAppCss } from "./helpers/app-css";

const read = (path: string) => readFileSync(path, "utf8");
const css = readAppCss();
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

it("announces the new position of the moved block", () => {
  expect(moveAnnouncement("Alabanza", 1, -1, 5)).toBe(
    "Alabanza: posición 1 de 5",
  );
  expect(moveAnnouncement("Alabanza", 1, 1, 5)).toBe(
    "Alabanza: posición 3 de 5",
  );
});
it("focus returns to the moved block's summary and a lone block hides the menu", () => {
  const src = menu();
  expect(src).toMatch(/useId\(\)/);
  expect(src).toMatch(/getElementById\(/);
  expect(src).toMatch(/\.focus\(/);
  expect(src).toMatch(/role="status"/);
  expect(src).toMatch(/if \(count <= 1\) return null/);
});
