import { describe, expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// «Planificado vs. real» is a section title (18/800). Without this
// rule the <strong> inside the 600 summary computed to 900, off the scale.
const css = readAppCss();

describe("live plan title", () => {
  it("uses the section title size and weight", () => {
    expect(css).toContain(
      ".live-plan-fold > summary > strong { font-size: var(--text-section); font-weight: var(--weight-heavy); }",
    );
  });
});

describe("live small details", () => {
  it("aligns the names under «Quiénes intervienen» with their heading", () => {
    expect(css).toMatch(
      /\.live-people :is\(ul, ol\)[^{]*\{ list-style: none; margin: 0; padding: 0; \}/,
    );
  });
  it("keeps the space of «Siguiente: Alabanza» that flex drops", () => {
    expect(css).toMatch(
      /\.live-next-word \{ flex: none; margin-inline-end: var\(--space-inline-icon\); \}/,
    );
  });
});
