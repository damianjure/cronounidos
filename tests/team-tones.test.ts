// Personas review 08/12/2026 (owner): team names show as a pill in the team
// tone (option C), team tones never use the hue of a red, yellow or green
// status, and two teams of the same church never share a tone (while there
// are six or fewer).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { teamTone, teamTones } from "@/lib/team-tone";

const tokens = readFileSync("src/app/tokens.css", "utf8");
const darkStart = tokens.indexOf("\n.dark {");
const themes = {
  light: tokens.slice(0, darkStart),
  dark: tokens.slice(darkStart),
};
const token = (css: string, name: string) => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`, "i"));
  if (!m) throw new Error(`missing --${name}`);
  return m[1];
};

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lin = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
// OKLCH hue in degrees (Björn Ottosson's matrices).
const hue = (hex: string) => {
  const [r, g, b] = rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
};
const gap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe("team tones stay apart from status colors", () => {
  for (const [theme, css] of Object.entries(themes)) {
    it(`${theme}: every tone is at least 25° from red, yellow and green`, () => {
      const status = ["status-red", "status-yellow", "status-green"].map((n) =>
        hue(token(css, n)),
      );
      for (let i = 0; i < 6; i++) {
        const tone = hue(token(css, `team-${i}`));
        for (const s of status) expect(gap(tone, s)).toBeGreaterThanOrEqual(25);
      }
    });

    it(`${theme}: the six tones are at least 25° from each other`, () => {
      const hues = Array.from({ length: 6 }, (_, i) =>
        hue(token(css, `team-${i}`)),
      );
      for (let i = 0; i < 6; i++)
        for (let j = i + 1; j < 6; j++)
          expect(gap(hues[i], hues[j])).toBeGreaterThanOrEqual(25);
    });

    it(`${theme}: the pill text reads at 4.5:1 on its tint, the panel and the page`, () => {
      for (let i = 0; i < 6; i++) {
        const fg = token(css, `team-${i}`);
        for (const bg of [
          token(css, `team-${i}-bg`),
          token(css, "panel"),
          token(css, "bg"),
        ])
          expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
      }
    });
  }
});

describe("teamTones: one tone per team of the church", () => {
  const teams = [
    { id: "f", name: "Transmisión" },
    { id: "a", name: "Multimedia" },
    { id: "c", name: "Programa" },
    { id: "b", name: "Música" },
    { id: "e", name: "Sonido Stream" },
    { id: "d", name: "Sonido" },
  ];

  it("gives six teams six different tones, by name", () => {
    const tones = teamTones(teams);
    expect([...tones.values()].sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(tones.get("a")).toBe(0); // Multimedia
    expect(tones.get("b")).toBe(1); // Música
    expect(tones.get("f")).toBe(5); // Transmisión
  });

  it("does not depend on the order the teams arrive in", () => {
    expect(teamTones([...teams].reverse())).toEqual(teamTones(teams));
  });

  it("starts over from the seventh team", () => {
    const tones = teamTones([...teams, { id: "g", name: "Vestíbulo" }]);
    expect(tones.get("g")).toBe(0);
  });

  it("keeps the id fallback in range and stable", () => {
    expect(teamTone("x")).toBe(teamTone("x"));
    expect(teamTone("x")).toBeLessThan(6);
  });
});
