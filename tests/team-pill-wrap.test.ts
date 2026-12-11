import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// E2E 10/12/2026 (iPhone 13): a long team name in its pill widened the page to
// 511 px, so the «Asignar» sheet grew past the screen and hid its checkbox.
const css = readFileSync("src/app/globals.css", "utf8");

describe("team pill never widens the page", () => {
  it("lets a long team name wrap inside the pill", () => {
    const rule = css.match(/\.team-tone-pill\s*\{([^}]*)\}/);
    expect(rule).not.toBeNull();
    expect(rule![1]).toMatch(/max-width:\s*100%/);
    expect(rule![1]).toMatch(/overflow-wrap:\s*anywhere/);
  });
});
