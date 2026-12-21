import { expect, it } from "vitest";
import { staleLines } from "../scripts/docs-al-dia.mjs";

const merged = new Set(["feat/plantillas-correo"]);

it("marca una entrada que dice «sin publicar» sobre una rama ya fusionada", () => {
  const text =
    "intro\n> Plantillas (sin publicar; rama `feat/plantillas-correo`)";
  expect(staleLines(text, merged)).toEqual([
    { line: 2, branch: "feat/plantillas-correo" },
  ]);
});

it("no marca una rama sin fusionar ni una entrada ya corregida", () => {
  expect(staleLines("sin publicar; rama `feat/otra-cosa`", merged)).toEqual([]);
  expect(
    staleLines(
      "rama `feat/plantillas-correo`, sin publicar. Al 21/12: fusionado",
      merged,
    ),
  ).toEqual([]);
});
