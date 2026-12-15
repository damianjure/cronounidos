import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const tokens = readFileSync("src/app/tokens.css", "utf8");

describe("fluidity, first batch", () => {
  it("marks the chosen item of the grey switchers with a 1 px accent line", () => {
    expect(css).toMatch(
      /\.coverage-tabs a, \.reunion-tabs a \{ border: 1px solid transparent;/,
    );
    expect(css).toMatch(
      /\.coverage-tabs a\[aria-current="page"\], \.reunion-tabs a\[aria-current="page"\] \{ border-color: var\(--accent\); \}/,
    );
  });

  it("does not shrink what spans the width when pressed", () => {
    expect(tokens).toMatch(/--press-dim: 0\.92;/);
    expect(css).toMatch(
      /\.account-sheet form > button\[type="submit"\]:active:not\(:disabled\)[^{]*\{ scale: none; filter: brightness\(var\(--press-dim\)\); \}/,
    );
    expect(css).toMatch(
      /\.tap-row > a:active, \.tap-row > button:active, \.fold-form > summary:active \{ scale: none; background-color: var\(--wash\);/,
    );
  });

  it("keeps shrinking the small things", () => {
    expect(css).toMatch(
      /\.icon-button:active:not\(:disabled\):not\(\.drag-handle\),\n\.more-links a:active \{\n {2}scale: var\(--scale-press\);/,
    );
  });
});
