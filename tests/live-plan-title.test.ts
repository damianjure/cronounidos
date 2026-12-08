import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// «Planificado vs. real» is a section title (rule 11: 20/800). Without this
// rule the <strong> inside the 600 summary computed to 900, off the scale.
const css = readFileSync("src/app/globals.css", "utf8");

describe("live plan title", () => {
  it("uses the section title size and weight", () => {
    expect(css).toContain(
      ".live-plan-fold > summary > strong { font-size: var(--text-lg); font-weight: var(--weight-heavy); }",
    );
  });
});
