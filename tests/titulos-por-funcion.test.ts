import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector}`);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf("}", at));
};

// S01: a generic h2 rule inside .main.estandar used to win over these. The sizes
// now live once, in the unified block (tests/unified-titles-pills-cards.test.ts).
describe("titles keep the scale of their role inside .main.estandar", () => {
  it("has no generic size rule that could win over the unified scale", () => {
    for (const selector of [
      ".main.estandar h2 {",
      ".main.estandar .item-title {",
    ])
      expect(rule(selector)).not.toMatch(/font-(size|weight)/);
  });
  it("sections are 18/800", () => {
    const body = rule(".section-heading,");
    expect(body).toContain("font-size: var(--text-section)");
    expect(body).toContain("font-weight: var(--weight-heavy)");
  });
});
