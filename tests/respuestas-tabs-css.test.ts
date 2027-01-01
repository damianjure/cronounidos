import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// Recorrido 18/11/2026: a 375 px las tres pestañas de «Respuestas» con su número
// no cabían. Medido otra vez el 22/12/2026: sin hueco entre pestañas, con 8 px a
// cada lado (el relleno no toca el texto) y el número pegado, entran a 320 px aun
// con dos cifras.
const css = readAppCss();
it("las pestañas de Respuestas se compactan para entrar en un celular", () => {
  expect(css).toMatch(/\.view-tabs \{\s*gap:\s*0;/);
  expect(css).toMatch(
    /\.main \.respuestas-tabs a\s*\{\s*padding-inline:\s*var\(--space-2\);/,
  );
  expect(css).toMatch(
    /\.respuestas-tabs \.respuestas-count\s*\{\s*margin-left:\s*var\(--space-1\);/,
  );
});

it("shows the number of the open tab as its own pill, so the tab stays centred", () => {
  // Same background as the open tab: the 8 px around the number would not show
  // and the text would look pushed to the left.
  expect(css).toMatch(
    /\.respuestas-tabs a\[aria-current="page"\] \.respuestas-count\s*\{\s*background:\s*var\(--selection-fg\);\s*color:\s*var\(--selection-bg\);/,
  );
});
