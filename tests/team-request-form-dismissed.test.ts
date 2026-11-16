import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// COMP-4. Sin entorno DOM: el contrato se fija sobre el código fuente.
const src = readFileSync("src/components/team-request-form.tsx", "utf8");

it("COMP-4: el contenido del diálogo depende de dismissed, no solo del aviso de la URL", () => {
  expect(src).toMatch(/const result = dismissed \? undefined : notified;/);
  // Cerrar el resultado sigue marcando el aviso como descartado.
  expect(src).toMatch(/if \(notified\) setDismissed\(true\);/);
});
