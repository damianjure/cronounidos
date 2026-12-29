// Personas review 08/12/2026 (owner): team names show as a pill in the team
// tone (option C), team tones never use the hue of a red, yellow or green
// status, and two teams of the same church never share a tone (while there
// are eight or fewer). 28/12/2026: eight tones with the Tinta palette; with
// that many the distance is measured on color as a whole, not on hue alone.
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
// OKLab (Björn Ottosson's matrices): straight distance between two colors.
const lab = (hex: string) => {
  const [r, g, b] = rgb(hex).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
const distance = (a: string, b: string) =>
  Math.hypot(...lab(a).map((v, i) => v - lab(b)[i]));
const TONES = 8;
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
    const tones = () =>
      Array.from({ length: TONES }, (_, i) => token(css, `team-${i}`));

    it(`${theme}: no tone can be taken for a red, yellow or green state`, () => {
      for (const state of ["status-red", "status-yellow", "status-green"])
        for (const tone of tones())
          expect(
            distance(tone, token(css, state)),
            `${tone} and --${state}`,
          ).toBeGreaterThanOrEqual(0.085);
    });

    it(`${theme}: the eight tones stay apart from each other`, () => {
      const all = tones();
      for (let i = 0; i < TONES; i++)
        for (let j = i + 1; j < TONES; j++)
          expect(
            distance(all[i], all[j]),
            `${all[i]} and ${all[j]}`,
          ).toBeGreaterThanOrEqual(0.1);
    });

    it(`${theme}: the pill text reads at 4.5:1 on its tint, the panel and the page`, () => {
      for (let i = 0; i < TONES; i++) {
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

  it("white text reads on every solid capsule, with a team or without", () => {
    for (const name of [
      ...Array.from({ length: TONES }, (_, i) => `team-${i}-solid`),
      "team-none-solid",
    ])
      expect(
        contrast(token(tokens, "on-solid"), token(tokens, name)),
        name,
      ).toBeGreaterThanOrEqual(4.5);
  });
});

describe("teamTones: one tone per team of the church", () => {
  const teams = [
    { id: "f", name: "Transmisión" },
    { id: "a", name: "Multimedia" },
    { id: "h", name: "Recepción" },
    { id: "c", name: "Programa" },
    { id: "b", name: "Música" },
    { id: "e", name: "Sonido Stream" },
    { id: "g", name: "Bienvenida" },
    { id: "d", name: "Sonido" },
  ];

  it("gives eight teams eight different tones, by name", () => {
    const tones = teamTones(teams);
    expect([...tones.values()].sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(tones.get("g")).toBe(0); // Bienvenida
    expect(tones.get("a")).toBe(1); // Multimedia
    expect(tones.get("f")).toBe(7); // Transmisión
  });

  it("does not depend on the order the teams arrive in", () => {
    expect(teamTones([...teams].reverse())).toEqual(teamTones(teams));
  });

  it("starts over from the ninth team", () => {
    const tones = teamTones([...teams, { id: "i", name: "Vestíbulo" }]);
    expect(tones.get("i")).toBe(0);
  });

  it("keeps the id fallback in range and stable", () => {
    expect(teamTone("x")).toBe(teamTone("x"));
    expect(teamTone("x")).toBeLessThan(TONES);
  });
});
