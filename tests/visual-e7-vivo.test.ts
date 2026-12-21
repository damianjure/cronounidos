import { resolveDesignTokens } from "./helpers/css-rules";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// E7 · option 8: on stage, «Ahora» is the big violet card (tokens --live-now-*)
// and the time left reads at 64 px at 360 px, heavy and tabular.
const css = readFileSync("src/app/globals.css", "utf8");

describe("live stage card", () => {
  it("paints the running activity with the live tokens, not the emphasis navy", () => {
    expect(css).toContain(
      ".live-now[data-active] { --emphasis-bg: var(--live-now-bg); --emphasis-fg: var(--live-now-fg); --emphasis-muted: var(--live-now-muted); --emphasis-edge: var(--live-now-bg); }",
    );
  });

  it("keeps readable text when the activity runs over time", () => {
    expect(css).toContain(
      ".live-now[data-active][data-overtime] { --emphasis-fg: var(--text); --emphasis-muted: var(--muted); }",
    );
  });

  it("shows the time left at 64 px on a 360 px phone", () => {
    const rule = css.match(/\.live-now \.live-timer \{[^}]*\}/)?.[0] ?? "";
    // 17.8vw of 360 px is 64 px.
    expect(resolveDesignTokens(rule)).toContain(
      "font-size: clamp(3rem, 17.8vw, 5rem)",
    );
    expect(rule).toContain("font-weight: var(--weight-heavy)");
    expect(resolveDesignTokens(rule)).toContain("line-height: 1");
  });
});

// V01: «Tiempo libre» turns the running card grey, so the violet card's
// foreground (dark in the dark theme) must give way to the page text.
describe("live stage card during free time", () => {
  it("re-points the foreground to the page text after the violet tokens", () => {
    const fix =
      ".live-now[data-active][data-free] { --emphasis-fg: var(--text); --emphasis-muted: var(--muted); }";
    expect(css).toContain(fix);
    expect(css.indexOf(fix)).toBeGreaterThan(
      css.indexOf(".live-now[data-active] { --emphasis-bg: var(--live-now-bg)"),
    );
  });
});
