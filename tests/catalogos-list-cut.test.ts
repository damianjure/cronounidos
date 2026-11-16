import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// CRONO-13. Sin entorno DOM: el contrato se fija sobre el código fuente.
const src = readFileSync(
  "src/app/(interno)/cronograma/catalogos/page.tsx",
  "utf8",
);
it("CRONO-13: pide una fila de más y avisa cuando recorta series y reuniones", () => {
  expect(src).toMatch(/\.limit\(SERIES_LIMIT \+ 1\)/);
  expect(src).toMatch(/\.limit\(MEETINGS_LIMIT \+ 1\)/);
  expect(src).toContain("seriesCut &&");
  expect(src).toContain("meetingsCut &&");
  // Los resúmenes por serie y las listas usan la lista ya recortada.
  expect(src).toMatch(/seriesList\.map\(async/);
  expect(src).not.toMatch(/meetings\.data\?\.map/);
  expect(src).not.toMatch(/seriesRows\.data\?\.map/);
});
