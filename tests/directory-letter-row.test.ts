import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");

it("on wide screens the letter heading spans the whole row instead of taking the name's column", () => {
  const wide = css.slice(css.indexOf("@container (min-width: 660px)"));
  const block = wide.slice(0, wide.indexOf("\n}\n"));
  expect(block).toMatch(
    /\.directory-letter\s*\{\s*grid-column:\s*1\s*\/\s*-1;/,
  );
  // Name and contact only: the arrow lives inside the name's link.
  expect(block).toMatch(
    /\.directory-person\s*\{\s*grid-template-columns:\s*minmax\(220px, 1fr\) minmax\(150px, 1fr\);/,
  );
});
