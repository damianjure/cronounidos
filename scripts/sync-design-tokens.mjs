import { readFileSync, writeFileSync } from "node:fs";

const stylesheet = new URL("../src/app/tokens.css", import.meta.url);
const output = new URL("../src/lib/design-tokens.ts", import.meta.url);
const css = readFileSync(stylesheet, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function declarations(selector) {
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`Falta el bloque de tokens ${selector}`);
  const body = css.slice(start, css.indexOf("}", start));
  return new Map(
    Array.from(
      body.matchAll(/^\s*--([\w-]+):\s*([^;]+);/gm),
      ([, name, value]) => [name, value.trim()],
    ),
  );
}

const light = declarations(":root,");
const dark = new Map([...light, ...declarations(".dark {")]);

function color(name, theme, seen = new Set()) {
  if (seen.has(name)) throw new Error(`Alias circular: --${name}`);
  seen.add(name);
  const value = theme.get(name);
  const alias = value?.match(/^var\(--([\w-]+)\)$/)?.[1];
  if (alias) return color(alias, theme, seen);
  if (!value || !/^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(value)) {
    throw new Error(`--${name} debe resolver a un color hexadecimal`);
  }
  return JSON.stringify(value);
}

const source = `// Generado por npm run design:sync desde src/app/tokens.css.
export const designTokens = {
  background: { light: ${color("bg", light)}, dark: ${color("bg", dark)} },
  browserChrome: ${color("browser-chrome", light)},
  paper: ${color("paper", light)},
  emphasis: { bg: ${color("emphasis-bg", light)}, fg: ${color("emphasis-fg", light)} },
  brandNextOnInk: ${color("brand-next-on-ink", light)},
} as const;

/** Phone browser bar: the color of the screen shown, not of the saved theme. */
export const browserBarColor = (theme: string, forcedDark: boolean) =>
  designTokens.background[forcedDark || theme === "dark" ? "dark" : "light"];
`;

if (process.argv.includes("--check")) {
  if (readFileSync(output, "utf8") !== source) {
    throw new Error(
      "Ejecutá npm run design:sync y guardá el archivo generado.",
    );
  }
} else {
  writeFileSync(output, source);
}
