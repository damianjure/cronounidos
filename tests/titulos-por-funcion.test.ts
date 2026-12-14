import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const rule = (selector: string) => {
  const at = css.indexOf(`\n${selector}`);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf("}", at));
};

// S01: `.main.estandar h2` (card title, 20/700) used to win over these.
describe("titles keep the scale of their role inside .main.estandar", () => {
  it("sections are 18/800", () => {
    const body = rule(
      ".main.estandar :is(.section-heading, .section-title > h2, .notice-group > h2)",
    );
    expect(body).toContain("font-size: var(--text-section)");
    expect(body).toContain("font-weight: var(--weight-heavy)");
  });
  it("empty states are 20/800", () => {
    expect(rule(".main.estandar .empty-state > h2")).toContain(
      "font-weight: var(--weight-heavy)",
    );
  });
});
