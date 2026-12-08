import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Old issue 7 (08/12/2026): in «Primeros pasos» the arrows followed each
// label, so they did not line up. They now sit on the right edge.
it("puts the setup step arrows on the right edge", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toMatch(
    /\.home-setup \.setup-steps a \{[^}]*justify-content: space-between;[^}]*width: 100%;/,
  );
});
