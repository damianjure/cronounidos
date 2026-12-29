import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PracticeLive } from "@/components/practice/practice-live";
import type { EditorBlock } from "@/lib/editor/model";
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

  // Owner, 29/12/2026: of one team, «Sigue» wears its colour in light.
  it("«Sigue» in light reads well and is far from «Ahora», on every team", () => {
    const same = ".live-next[data-same-team]";
    const mix = (cssValue(same, "background") ?? "").match(
      /^color-mix\(in srgb, var\(--k-solid\) (\d+)%, var\(--on-solid\)\)$/,
    );
    expect(mix).not.toBeNull();
    const part = Number(mix![1]) / 100;
    expect(cssValue(same, "color")).toBe("var(--on-tint)");
    const ink = tokens.match(/--on-tint: (#[0-9a-f]{6})/)![1]!;
    const tint = (hex: string) =>
      `#${[1, 3, 5]
        .map((i) =>
          Math.round(
            parseInt(hex.slice(i, i + 2), 16) * part + 255 * (1 - part),
          )
            .toString(16)
            .padStart(2, "0"),
        )
        .join("")}`;
    for (const [rule, hex] of tokens.matchAll(
      /--team-(?:\d|none)-solid: (#[0-9a-f]{6})/g,
    )) {
      expect(contrast(ink, tint(hex)), rule).toBeGreaterThanOrEqual(7);
      expect(contrast(hex, tint(hex)), rule).toBeGreaterThanOrEqual(3);
    }
  });

  // En vivo is always dark: its boxes and its focus ring are made for that.
  it("the boxes and the focus ring inside a light «Sigue» are seen", () => {
    expect(css).toMatch(
      /\.live-next\[data-same-team\] :is\(\.live-note, \.live-file\) \{[^}]*background: var\(--on-solid\)/,
    );
    expect(css).toMatch(
      /\.live-next\[data-same-team\] :focus-visible \{ outline-color: var\(--on-tint\)/,
    );
  });

  it("the practice shows the two bands as En vivo does", () => {
    const html = (now: string, next: string) =>
      renderToStaticMarkup(
        createElement(PracticeLive, {
          blocks: [now, next].map((name, i) => ({
            id: String(i),
            name,
            durationSeconds: 300,
          })) as unknown as EditorBlock[],
          onExit: () => {},
        }),
      );
    expect(html("Anuncios", "Ofrenda")).toContain("data-same-team");
    expect(html("Anuncios", "Alabanza")).not.toContain("data-same-team");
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
