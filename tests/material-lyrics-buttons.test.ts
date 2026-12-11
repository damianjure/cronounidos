import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("la fila «Letras corregidas» ofrece copiar y descargar la letra sin bajar al bloque", () => {
  const page = readFileSync("src/app/(interno)/material/[id]/page.tsx", "utf8");
  expect(page).toMatch(
    /r\.status === "pending" && lyricsBySong\.get\(r\.songId\) && \(\s*<LyricsActions/,
  );
});

it("MC-5: los botones de letra solo se ofrecen a quien puede marcar y con la reunión abierta", () => {
  const page = readFileSync("src/app/(interno)/material/[id]/page.tsx", "utf8");
  expect(page).toMatch(
    /r\.status === "pending" &&\s*caps\.canMark &&\s*!view\.data\.locked/,
  );
});
