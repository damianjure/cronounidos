import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// F6-09: the Fecha of «Nuevo ensayo» gave no hint of the format to type.
const page = readFileSync("src/app/(interno)/ensayos/nuevo/page.tsx", "utf8");

it("the date field says the format and is linked to its hint", () => {
  expect(page).toMatch(/id="rehearsal-date-hint"/);
  expect(page).toMatch(/día\/mes\/año/);
  expect(page).toMatch(
    /name="date"[^>]*aria-describedby="rehearsal-date-hint"/,
  );
});
