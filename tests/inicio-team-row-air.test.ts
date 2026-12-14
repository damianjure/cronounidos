import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The «Equipo» row closes Inicio as one more group: it takes the group gap
// (DESIGN.md «Estándar de pantalla»), not the 32 px that option B replaced.
it("separates the «Equipo» row with the group gap", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toContain(
    ".vista-inicio > .tap-list {\n  margin-top: var(--space-group);",
  );
});
