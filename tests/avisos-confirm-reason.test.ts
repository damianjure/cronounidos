import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// MC-15: «Confirmar» sits in the same form as the optional «motivo» (min 3
// characters). A 1–2 character reason must not block confirming: only
// «No puedo» needs a valid reason.
it("«Confirmar» skips the reason's validation", () => {
  const src = readFileSync("src/app/(interno)/avisos/page.tsx", "utf8");
  const button = src.match(
    /<SubmitButton[^>]*value="confirmed"[\s\S]*?<\/SubmitButton>/,
  )?.[0];
  expect(button).toBeDefined();
  expect(button).toContain("formNoValidate");
});
