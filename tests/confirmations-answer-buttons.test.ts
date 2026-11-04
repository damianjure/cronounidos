import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Audit 2026-11-03 (M4): «No puedo» was a bare disclosure next to outlined
// answer buttons, so the row of answers looked misaligned.
const css = readFileSync("src/app/globals.css", "utf8");

it("styles «No puedo» like the other answer buttons", () => {
  const rule = css.match(
    /\.person-actions > details > summary,\s*\.editor-toolbar > details > summary\s*\{([^}]*)\}/,
  );
  expect(rule?.[1]).toContain("min-height: 44px");
  expect(rule?.[1]).toContain("border: 1px solid var(--control)");
  expect(rule?.[1]).toContain("border-radius: var(--radius-sm)");
});
