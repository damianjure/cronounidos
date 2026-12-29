import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";
import { cssValue } from "./helpers/css-rules";

// Desktop audit 2026-11-03 (A2): secondary text and pills fell under 4.5:1.
// These pairs are the real combinations the app renders as text.
const tokens = readFileSync("src/app/tokens.css", "utf8");
function block(scope: ":root" | ".dark") {
  const start = tokens.indexOf(scope === ":root" ? ":root," : ".dark {");
  return tokens.slice(start, tokens.indexOf("}", start));
}
const light = block(":root");
const dark = block(".dark");
const token = (css: string, name: string, fallback = "") => {
  const value = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
  const result =
    value ?? fallback.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
  if (!result) throw new Error(`--${name} not found`);
  return result;
};
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("text contrast on the surfaces the app uses", () => {
  const surfaces = ["bg", "panel", "wash", "live-over-bg", "live-next-bg"];
  for (const [theme, css] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    for (const text of ["muted", "accent", "text"]) {
      for (const surface of surfaces) {
        // .dark only overrides what changes; fall back to :root otherwise.
        const fg = token(css, text, light);
        const bg = token(css, surface, light);
        // Accent is link/pill text only on neutral surfaces, never on live status fills.
        if (text === "accent" && surface.startsWith("live-")) continue;
        it(`${theme}: --${text} on --${surface} is at least 4.5:1`, () => {
          expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
        });
      }
    }
    for (const [fg, bg] of [
      ["emphasis-fg", "emphasis-bg"],
      ["emphasis-muted", "emphasis-bg"],
      ["emphasis-btn-fg", "emphasis-btn-bg"],
    ]) {
      it(`${theme}: --${fg} on --${bg} is at least 4.5:1`, () => {
        expect(
          ratio(token(css, fg, light), token(css, bg, light)),
        ).toBeGreaterThanOrEqual(4.5);
      });
    }
    it(`${theme}: pill text (--status-green) on --wash is at least 4.5:1`, () => {
      expect(
        ratio(token(css, "status-green", light), token(css, "wash", light)),
      ).toBeGreaterThanOrEqual(4.5);
    });
  }
  // WCAG 1.4.11: the border of an input must reach 3:1 against what it sits on.
  for (const [theme, css] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    for (const surface of ["bg", "panel", "wash"]) {
      it(`${theme}: control border on --${surface} is at least 3:1`, () => {
        expect(
          ratio(token(css, "control", light), token(css, surface, light)),
        ).toBeGreaterThanOrEqual(3);
      });
    }
  }
  it("keeps the logo tagline readable without opacity", () => {
    const css = readAppCss().replace(/\/\*[\s\S]*?\*\//g, "");
    const rule = css.match(/\.logo small \{[^}]*\}/)?.[0] ?? "";
    expect(rule).not.toMatch(/opacity/);
    expect(rule).toMatch(/color:\s*var\(--muted\)/);
  });
  // Axe flagged disabled and busy buttons: opacity halves the text contrast
  // (outline 3.1:1, primary while busy 3.6:1). Color carries the state instead.
  it.each(["button:disabled", '.button[aria-busy="true"]'])(
    "%s keeps its text readable without opacity",
    (selector) => {
      const css = readAppCss().replace(/\/\*[\s\S]*?\*\//g, "");
      const start = css.indexOf(`\n${selector} {`);
      expect(start).toBeGreaterThan(-1);
      const rule = css.slice(start, css.indexOf("}", start));
      expect(rule).not.toMatch(/opacity:\s*0?\.\d/);
      // A disabled button states itself with color; a busy one keeps its own.
      if (selector === "button:disabled")
        expect(rule).toMatch(/color:\s*var\(--muted\)/);
    },
  );
  // 29/12/2026: a busy primary took the muted text of a disabled button on its
  // solid fill, and «Procesando…» could not be read in either theme.
  it("a busy primary keeps the text color of its own fill", () => {
    const busy = '.button-primary:disabled[aria-busy="true"]';
    expect(cssValue(busy, "color")).toBe("var(--primary-text)");
    for (const css of [light, dark])
      expect(
        ratio(token(css, "primary-text", light), token(css, "accent", light)),
      ).toBeGreaterThanOrEqual(4.5);
  });
});
