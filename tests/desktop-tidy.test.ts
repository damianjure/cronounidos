import { expect, it } from "vitest";
import { readFileSync } from "node:fs";

const css = readFileSync("src/app/globals.css", "utf8");

it("field grids do not stretch inputs when a neighbour has a hint", () => {
  expect(css).toMatch(/\.field-grid \{[^}]*align-items: start;/);
});

it("admin tabs stay compact and left aligned on desktop", () => {
  expect(css).toMatch(
    /@media \(min-width: 720px\) \{\s*\.section-tabs-compact \{ width: fit-content; \}/,
  );
});

it("the live heading title can shrink instead of sliding under the buttons", () => {
  expect(css).toMatch(/\.live-heading > div:first-child \{\s*min-width: 0;/);
});
