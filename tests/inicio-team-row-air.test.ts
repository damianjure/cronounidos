import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// The «Equipo» row closes Inicio as one more group: it takes the group gap
// (DESIGN.md «Estándar de pantalla»), not the 32 px that option B replaced.
it("separates the «Equipo» row with the group gap", () => {
  const css = readAppCss();
  expect(css).toContain(
    ".vista-inicio > .tap-list {\n  margin-top: var(--space-group);",
  );
});
