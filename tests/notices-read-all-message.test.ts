import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// F6-01: «Marcar todo como leído» gave no sign that it had worked.
it("the notices page has a message for the mark-all-read answer", () => {
  const page = readFileSync("src/app/(interno)/avisos/page.tsx", "utf8");
  expect(page).toMatch(
    /leidos: "Marcaste todas las notificaciones como leídas\."/,
  );
});
