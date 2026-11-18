import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Recorrido 18/11/2026: a 375 px las tres pestañas de «Respuestas» con su número
// no cabían y «Feedback» quedaba a medio ver. Medido en el navegador: con el
// hueco de 8 px, sin relleno lateral y el número pegado, entran aun con dos cifras.
const css = readFileSync("src/app/globals.css", "utf8");
it("las pestañas de Respuestas se compactan para entrar en un celular", () => {
  expect(css).toMatch(/\.respuestas-tabs\s*\{\s*gap:\s*var\(--space-2\);/);
  expect(css).toMatch(/\.respuestas-tabs a\s*\{\s*padding-inline:\s*0;/);
  expect(css).toMatch(
    /\.respuestas-tabs \.respuestas-count\s*\{\s*margin-left:\s*var\(--space-1\);/,
  );
});
