import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("MC-5: los botones de letra solo se ofrecen a quien puede marcar y con la reunión abierta", () => {
  const page = readFileSync("src/app/(interno)/material/[id]/page.tsx", "utf8");
  expect(page).toMatch(
    /r\.status === "pending" &&\s*caps\.canMark &&\s*!view\.data\.locked/,
  );
});
