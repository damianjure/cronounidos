import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

const design = readFileSync("DESIGN.md", "utf8");
const css = readAppCss();

// Every shared class named in «Patrones de pantalla» must exist in globals.css,
// so the document and the code cannot drift apart.
it("las clases compartidas de DESIGN.md existen en globals.css", () => {
  const section = design.split("## Patrones de pantalla")[1]?.split("## ")[0];
  expect(section).toBeTruthy();
  const classes = new Set(
    [...(section as string).matchAll(/`\.([a-z][a-z0-9-]*)/g)].map((m) => m[1]),
  );
  expect(classes.size).toBeGreaterThan(8);
  for (const name of classes)
    expect(css, `.${name}`).toMatch(new RegExp(`\\.${name}[\\s,{:.\\[>]`));
});
