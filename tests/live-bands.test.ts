import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";
import { cssValue, resolveDesignTokens } from "./helpers/css-rules";

// En vivo and Escenario as bands of the team's colour (owner, 28/12/2026).
const css = readAppCss();
const tokens = readFileSync("src/app/tokens.css", "utf8");

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

describe("the bands of En vivo", () => {
  it("every team colour, and the grey of no team, reads white on it", () => {
    const solids = [
      ...tokens.matchAll(/--team-(?:\d|none)-solid: (#[0-9a-f]{6})/g),
    ];
    expect(solids.length).toBeGreaterThanOrEqual(9);
    for (const [rule, hex] of solids)
      expect(contrast(hex, "#ffffff"), rule).toBeGreaterThanOrEqual(4.5);
  });

  // Owner, 29/12/2026: only «Ahora» is filled, and nothing dazzles the room.
  // A band is dark unless it is named here, so a new one is born dark.
  const FILLED = ".live-band:is(.live-now, .follow-now, .follow-turn)";
  it("a band is dark, with its team's colour on the edge; «Ahora» is filled", () => {
    expect(cssValue(".live-band", "background")).toBe("var(--panel)");
    expect(cssValue(".live-band", "color")).toBe("var(--text)");
    expect(cssValue(".live-band", "box-shadow")).toBe("inset 8px 0 0 var(--k)");
    expect(cssValue(FILLED, "background")).toBe("var(--k-solid)");
    expect(cssValue(FILLED, "color")).toBe("var(--on-solid)");
    // Same weight as the rule that hands down the band's text color: it has to
    // come after it, or «Sigue · 10:20» loses the team's color.
    const tag = css.indexOf(
      ".live-stage .live-next > .live-tag { color: var(--k); }",
    );
    const inherit = css.indexOf(".main .live-band :is(h2, h3, p");
    expect(inherit).toBeGreaterThan(-1);
    expect(tag).toBeGreaterThan(inherit);
    // «Sigue» and «Después» never paint themselves back.
    expect(css).not.toMatch(
      /\.live-(?:next|line|after)(?![\w-])[^{},]*\{[^}]*background: (?:var\(--(?:k-solid|on-solid)\)|color-mix)/,
    );
  });

  it("what is not «Ahora» gives almost no light, and reads well", () => {
    const night = tokens.slice(tokens.indexOf("\n.dark {"));
    const token = (name: string) =>
      night.match(new RegExp(`--${name}: (#[0-9a-f]{6})`))![1]!;
    for (const surface of ["panel", "bg", "wash"]) {
      expect(luminance(token(surface)), surface).toBeLessThan(0.06);
      expect(contrast(token("text"), token(surface)), surface).toBeGreaterThan(
        7,
      );
    }
  });

  it("the boxes inside a dark band are seen, one step darker", () => {
    const box = ".live-band:is(.live-next, .live-line) .live-file";
    expect(cssValue(box, "background")).toBe("var(--bg)");
    expect(cssValue(box, "border-color")).toBe("var(--control)");
  });

  // White, it was the brightest thing on the stage. The tokens change, not the
  // button, so its busy and disabled states follow.
  it("the main button of the live bar is dark in every state", () => {
    expect(cssValue(".live-actionbar", "--primary-bg")).toBe("var(--wash)");
    expect(cssValue(".live-actionbar", "--primary-text")).toBe("var(--text)");
    expect(cssValue(".live-actionbar .button-primary", "border")).toBe(
      "1px solid var(--control)",
    );
  });

  it("the team's colour wins over the band's own default", () => {
    // Zero specificity: with a plain class every band would be grey.
    expect(css).toMatch(/:where\(\.live-band\) \{ --k:/);
    expect(css).not.toMatch(/\n\.live-band \{ --k:/);
  });

  it("shows the time left at 64 px or more on a 360 px phone", () => {
    const size = resolveDesignTokens(
      cssValue(".live-timer", "font-size") ?? "",
    );
    const [, min, vw] = size.match(/clamp\(([\d.]+)rem, ([\d.]+)vw/)!;
    expect(Math.max(Number(min) * 16, Number(vw) * 3.6)).toBeGreaterThanOrEqual(
      64,
    );
  });

  it("over time the clock turns red on white, whatever the team's colour", () => {
    expect(css).toMatch(
      /\.live-now\[data-overtime\] :is\(\.live-timer, \.live-stage-timer\) \{[^}]*background: var\(--on-solid\); color: var\(--status-red-solid\)/,
    );
  });

  it("the numbers and letters use the rounded face", () => {
    expect(css).toMatch(
      /\.live-timer, \.live-stage-timer \{[^}]*font-family: var\(--font-live\)/,
    );
  });

  // Owner, 28/12/2026: on the stage «Sigue» is always seen whole.
  it("the stage never cuts what comes next, and a phone lying down shows it beside", () => {
    expect(css).toMatch(/\.live-stage > \* \{ flex-shrink: 0; \}/);
    for (const token of ["timer", "hero", "now"])
      expect(tokens).toMatch(
        new RegExp(`--text-live-stage-${token}: clamp\\([^;]*dvh`),
      );
    const lying = css
      .split("@media (orientation: landscape) and (max-height: 500px)")[1]!
      .slice(0, 900);
    expect(lying).toMatch(/\.live-stage\[open\] \{ display: grid;/);
    expect(lying).toMatch(/\.live-band:not\(\.live-now\) \{ grid-column: 2;/);
  });

  // Lying down, the live menu went past the screen and its first row was lost.
  it("a menu never grows past the screen", () => {
    expect(css).toMatch(
      /\.menu-content \{ max-height: var\(--radix-dropdown-menu-content-available-height\); overflow-y: auto;/,
    );
  });
});
