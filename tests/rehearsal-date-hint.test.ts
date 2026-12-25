import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// F6-09: la Fecha de «Nuevo ensayo» no avisaba el formato que se escribe a mano.
// Plan 4.3: esa pantalla se borró; la pregunta «¿Cuándo?» de «Ensayo de mi
// equipo», en Nueva reunión, conserva el aviso y su enlace accesible.
const form = readFileSync(
  "src/components/editor/new-rehearsal-form.tsx",
  "utf8",
);

it("the date field says the format and is linked to its hint", () => {
  expect(form).toMatch(/id="rehearsal-date-hint"/);
  expect(form).toMatch(/día\/mes\/año/);
  expect(form).toMatch(
    /name="date"[^>]*aria-describedby="rehearsal-date-hint"/s,
  );
});
