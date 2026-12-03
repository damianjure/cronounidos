import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Audit 03/12/2026: a bare input or select (no `.field`) had no border at all.
const css = readFileSync("src/app/globals.css", "utf8");

it("gives every bare input and select a visible box", () => {
  const base = css.match(
    /\n:where\(\s*input:not\([^)]*\),\s*select\s*\) \{([^}]*)\}/,
  )?.[1];
  expect(base).toContain("border: 1px solid var(--control)");
  expect(base).toContain("background-color: var(--bg)");
  expect(base).toContain("min-height: 44px");
});
