import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Recorrido 18/11/2026: a 375 px las tres pestañas de «Respuestas» con su número
// no cabían. Medido otra vez el 22/12/2026: sin hueco entre pestañas, con 8 px a
// cada lado (el relleno no toca el texto) y el número pegado, entran a 320 px aun
// con dos cifras.
const css = readFileSync("src/app/globals.css", "utf8");
it("las pestañas de Respuestas se compactan para entrar en un celular", () => {
  expect(css).toMatch(
    /\.admin-tabs,[^{}]*\.detail-section-nav\s*\{\s*gap:\s*0;/,
  );
  expect(css).toMatch(
    /\.main \.respuestas-tabs a\s*\{\s*padding-inline:\s*var\(--space-2\);/,
  );
  expect(css).toMatch(
    /\.respuestas-tabs \.respuestas-count\s*\{\s*margin-left:\s*var\(--space-1\);/,
  );
});
