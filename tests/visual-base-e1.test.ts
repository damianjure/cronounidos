import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Avatar } from "@/components/avatar";
import { Button } from "@/components/ui/button";
import { avatarTone } from "@/lib/avatar";
import { readAppCss } from "./helpers/app-css";

// Visual improvements, stage E1 (docs/PLAN-MEJORAS-VISUALES.md).
const tokens = readFileSync("src/app/tokens.css", "utf8");
const css = readAppCss();
function block(scope: ":root" | ".dark") {
  const start = tokens.indexOf(scope === ":root" ? ":root," : ".dark {");
  return tokens.slice(start, tokens.indexOf("}", start));
}
const light = block(":root");
const dark = block(".dark");
const hex = (src: string, name: string) =>
  src.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
const pick = (src: string, name: string) => hex(src, name) ?? hex(light, name);
function luminance(h: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const cssRule = (selector: string) => {
  const at = css.indexOf(`\n${selector} {`);
  return at < 0 ? "" : css.slice(at, css.indexOf("}", at));
};

describe("S1 · dark emphasis card", () => {
  it("is ink that stands out from the page by day and by night", () => {
    expect(hex(dark, "emphasis-bg")).toBe("#4a4a56");
    expect(hex(dark, "emphasis-fg")).toBe("#ffffff");
    expect(
      ratio(pick(dark, "emphasis-fg")!, pick(dark, "emphasis-bg")!),
    ).toBeGreaterThanOrEqual(7);
    expect(
      ratio(pick(light, "emphasis-bg")!, pick(light, "bg")!),
    ).toBeGreaterThanOrEqual(7);
  });
  it("draws the card border with --emphasis-edge", () => {
    expect(
      hex(light, "emphasis-edge") ??
        light.match(/--emphasis-edge:\s*var\(--emphasis-bg\)/)?.[0],
    ).toBeTruthy();
    expect(css).toMatch(
      /\.home-next-focus[^{]*\{[^}]*border-color:\s*var\(--emphasis-edge\)/,
    );
  });
});

describe("S2 · three button levels", () => {
  it("offers a text level beside primary and secondary", () => {
    const html = renderToStaticMarkup(
      Button({ variant: "text", children: "Ver más" }),
    );
    expect(html).toContain("button-text");
    expect(cssRule(".button-text")).toMatch(/color:\s*var\(--accent\)/);
  });
  it("draws «volver» as a text link: no pill border, still 44 px", () => {
    const rule = cssRule(".back-link");
    expect(rule).toMatch(/border:\s*0/);
    expect(rule).toMatch(/color:\s*var\(--accent\)/);
    expect(rule).toMatch(/min-height:\s*44px/);
  });
});

describe("S3 · one tone per person", () => {
  it("always gives the same initials the same tone, out of six", () => {
    expect(avatarTone("LM")).toBe(avatarTone("LM"));
    const tones = new Set(
      ["LM", "DP", "AR", "JC", "SB", "MG", "AB", "ZZ"].map(avatarTone),
    );
    for (const t of tones) expect(t).toBeGreaterThanOrEqual(0);
    for (const t of tones) expect(t).toBeLessThan(6);
    expect(tones.size).toBeGreaterThan(2);
  });
  it("leaves a vacant place («··») neutral", () => {
    expect(avatarTone("··")).toBeUndefined();
    expect(avatarTone("")).toBeUndefined();
  });
  it("marks the tone on initials and keeps it as the ring around a photo", () => {
    const tone = avatarTone("LM");
    expect(renderToStaticMarkup(Avatar({ initials: "LM" }))).toContain(
      `data-tone="${tone}"`,
    );
    // With a photo the tone stays: it draws the ring around the photo.
    expect(
      renderToStaticMarkup(Avatar({ initials: "LM", url: "/p.jpg" })),
    ).toContain(`data-tone="${tone}"`);
    expect(renderToStaticMarkup(Avatar({ initials: "··" }))).not.toContain(
      "data-tone",
    );
  });
  for (const [theme, src] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    for (let i = 0; i < 6; i++) {
      it(`${theme}: avatar tone ${i} text reaches 4.5:1`, () => {
        expect(
          ratio(pick(src, `avatar-${i}-fg`)!, pick(src, `avatar-${i}-bg`)!),
        ).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
  it("colors each tone from its tokens", () => {
    for (let i = 0; i < 6; i++)
      expect(css).toContain(`.avatar[data-tone="${i}"]`);
  });
});

describe("S4 · team tones (tokens only)", () => {
  for (const [theme, src] of [
    ["light", light],
    ["dark", dark],
  ] as const) {
    for (let i = 0; i < 8; i++) {
      it(`${theme}: team ${i} reads on panel, bg and its own tint`, () => {
        const fg = pick(src, `team-${i}`)!;
        for (const surface of ["panel", "bg", `team-${i}-bg`])
          expect(ratio(fg, pick(src, surface)!)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
});
