import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// Old issue 7 (08/12/2026): in «Primeros pasos» the arrows followed each
// label, so they did not line up. They now sit on the right edge.
it("puts the setup step arrows on the right edge", () => {
  const css = readAppCss();
  expect(css).toMatch(
    /\.home-setup \.setup-steps a \{[^}]*justify-content: space-between;[^}]*width: 100%;/,
  );
});
