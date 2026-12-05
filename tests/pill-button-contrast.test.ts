import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// V2 etapa 1 (S9): the scanner flagged `.pill` and `.button-primary`. By hand
// every pair is above 4.5:1 in both themes; this pins that result.
const css = readFileSync("src/app/tokens.css", "utf8");
const dark = css.slice(
  css.indexOf(".dark {"),
  css.indexOf("}", css.indexOf(".dark {")),
);
const root = css.slice(css.indexOf(":root,"), css.indexOf(".dark {"));
const hex = (s: string | undefined) => s?.match(/#[0-9a-fA-F]{6}/g) ?? [];
function pick(name: string, theme: 0 | 1): string {
  const own = (theme ? dark : root).match(new RegExp(`--${name}:\\s*([^;]+);`));
  const value = (own ?? root.match(new RegExp(`--${name}:\\s*([^;]+);`)))![1];
  const ref = value.match(/^var\(--([\w-]+)\)$/);
  if (ref) return pick(ref[1], theme);
  const colors = hex(value);
  if (!colors.length) throw new Error(`--${name}: ${value}`);
  return (colors.length === 2 ? colors[theme] : colors[0]) as string;
}
const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const pairs = [
  ["status-green", "wash"],
  ["status-neutral-fg", "status-neutral-bg"],
  ["coverage-green-fg", "coverage-green-bg"],
  ["coverage-yellow-fg", "coverage-yellow-bg"],
  ["status-gray", "panel"],
  ["coverage-red-fg", "coverage-red-bg"],
  ["primary-text", "primary-bg"],
] as const;
for (const theme of [0, 1] as const)
  for (const [fg, bg] of pairs)
    it(`${theme ? "dark" : "light"}: --${fg} on --${bg} is at least 4.5:1`, () => {
      expect(ratio(pick(fg, theme), pick(bg, theme))).toBeGreaterThanOrEqual(
        4.5,
      );
    });
