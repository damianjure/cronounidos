import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { designTokens } from "@/lib/design-tokens";
import { readAppCss } from "./helpers/app-css";

// src/app/tokens.css is the design system's source of truth: colors live there
// and everything else references them by name.
const TOKENS = "src/app/tokens.css";
const MIRROR = "src/lib/design-tokens.ts";
const MAIL_HTML = "src/lib/notifications/mail-html.ts";
const COLOR =
  /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|light-dark)\(/;

function files(dir: string, ext: RegExp): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path, ext);
    return ext.test(name) ? [path] : [];
  });
}
// Comments may mention colors; only declarations and code count.
const code = (text: string) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const tokens = readFileSync(TOKENS, "utf8");
type Scope = ":root" | ".dark";
const block = (scope: Scope) => {
  const start = tokens.indexOf(scope === ":root" ? ":root," : ".dark {");
  return tokens.slice(start, tokens.indexOf("}", start));
};
function token(name: string, scope: Scope) {
  return block(scope)
    .match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1]
    .trim();
}

function color(name: string, scope: Scope, seen: string[] = []): string {
  const value = token(name, scope) ?? token(name, ":root");
  const alias = value?.match(/^var\(--([\w-]+)\)$/);
  if (alias && !seen.includes(name))
    return color(alias[1], scope, [...seen, name]);
  if (!value || !/^#[\da-f]{6}$/i.test(value))
    throw new Error(`${scope} --${name}: expected a hex color, got ${value}`);
  return value;
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function mix(fg: string, bg: string, fraction: number) {
  const base = rgb(bg);
  return `#${rgb(fg)
    .map((c, i) =>
      Math.round(c * fraction + base[i] * (1 - fraction))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}
function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((channel) => {
    const c = channel / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(fg: string, bg: string) {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

describe("design tokens", () => {
  it("keeps every color literal in tokens.css", () => {
    const offenders = [
      ...files("src", /\.css$/).filter((f) => f !== TOKENS),
      // Mail HTML cannot use CSS variables: its palette is the one
      // DESIGN.md › Correos fixes for every email client.
      ...files("src", /\.(ts|tsx)$/).filter(
        (f) => f !== MIRROR && f !== MAIL_HTML,
      ),
    ].flatMap((file) =>
      code(readFileSync(file, "utf8"))
        .split("\n")
        .flatMap((line, i) =>
          COLOR.test(line) ? [`${file}:${i + 1}: ${line.trim()}`] : [],
        ),
    );
    expect(offenders).toEqual([]);
  });

  it("uses design tokens for CSS typography", () => {
    const rawTypography =
      /(?:^|[;{])\s*font-(?:family|size|weight|style)\s*:(?!\s*(?:var\(|inherit\b|normal\b))\s*[^;{}]+(?=;|})/gm;
    const offenders = files("src", /\.css$/)
      .filter((file) => file !== TOKENS)
      .flatMap((file) =>
        Array.from(
          code(readFileSync(file, "utf8")).matchAll(rawTypography),
          (match) => `${file}: ${match[0].trim()}`,
        ),
      );
    expect(offenders).toEqual([]);
  });

  it("uses CSS tokens for margins, padding and gaps", () => {
    const spacing =
      /(?:^|[;{])\s*(?:(?:row-|column-)?gap|(?:scroll-)?(?:padding|margin)(?:-[a-z]+)*)\s*:\s*([^;{}]+)/gm;
    const literalLength = /(?:^|[^\w-])-?(?:\d*\.)?\d+(?:px|rem|em|lh)\b/;
    const offenders = files("src", /\.css$/)
      .filter((file) => file !== TOKENS)
      .flatMap((file) =>
        Array.from(code(readFileSync(file, "utf8")).matchAll(spacing))
          .filter((match) => literalLength.test(match[1]))
          .map((match) => `${file}: ${match[0].trim()}`),
      );
    expect(offenders).toEqual([]);
  });

  it("only references tokens that exist", () => {
    const css = files("src", /\.css$/).map((f) => readFileSync(f, "utf8"));
    const defined = new Set(
      css.flatMap((text) =>
        [...text.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]),
      ),
    );
    const used = new Set(
      css.flatMap((text) =>
        [...text.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1]),
      ),
    );
    // next/font injects these two at runtime; Radix, the room left for a menu.
    const missing = [...used].filter(
      (v) =>
        !defined.has(v) &&
        ![
          "--font-nunito-sans",
          "--font-nunito",
          "--radix-dropdown-menu-content-available-height",
        ].includes(v),
    );
    expect(missing).toEqual([]);
  });

  it("mirrors the values JavaScript needs", () => {
    expect(token("bg", ":root")).toBe(designTokens.background.light);
    expect(token("bg", ".dark")).toBe(designTokens.background.dark);
    expect(color("browser-chrome", ":root")).toBe(designTokens.browserChrome);
    execFileSync(process.execPath, [
      "scripts/sync-design-tokens.mjs",
      "--check",
    ]);
    expect(token("paper", ":root")).toBe(designTokens.paper);
  });
});

const palettes = {
  light: {
    scope: ":root",
    nextViolet: 0.12,
    colors: {
      bg: "#e7e7ea",
      panel: "#f6f6f7",
      text: "#1b1b1f",
      muted: "#4c4c54",
      control: "#6c6c75",
      accent: "#1b1b1f",
      "primary-text": "#ffffff",
      "status-yellow": "#7a4a00",
      "coverage-yellow-bg": "#fdebc9",
      "status-red": "#a3262a",
      "status-green": "#1b6932",
      "live-now-bg": "#6d28d9",
    },
  },
  dark: {
    scope: ".dark",
    nextViolet: 0.18,
    colors: {
      bg: "#121215",
      panel: "#2e2e35",
      text: "#f2f2f4",
      muted: "#c6c6cf",
      control: "#9a9aa5",
      accent: "#f2f2f4",
      "primary-text": "#1b1b1f",
      "status-yellow": "#f6c665",
      "coverage-yellow-bg": "#4e3e19",
      "status-red": "#ff9d94",
      "status-green": "#7ddc9a",
      "live-now-bg": "#c4a5ff",
    },
  },
} as const;

describe.each(Object.entries(palettes))("Tinta: %s", (_, palette) => {
  const { scope, colors, nextViolet } = palette;
  const get = (name: string) => color(name, scope);

  it("serves the approved palette and the derived live colors", () => {
    for (const [name, expected] of Object.entries(colors))
      expect(get(name), `--${name}`).toBe(expected);
    const violet = colors["live-now-bg"];
    const onViolet = colors["primary-text"];
    for (const name of ["live-next-line", "live-next-tag", "live-nav"])
      expect(get(name), `--${name}`).toBe(violet);
    for (const name of ["live-now-fg", "live-tag-text"])
      expect(get(name), `--${name}`).toBe(onViolet);
    expect(get("live-now-muted")).toBe(mix(onViolet, violet, 0.88));
    expect(get("live-next-bg")).toBe(mix(violet, colors.panel, nextViolet));
  });

  it("keeps existing status names as aliases of one color per state", () => {
    for (const [alias, target] of Object.entries({
      danger: "status-red",
      "sync-offline": "status-red",
      "sync-online": "status-green",
      "coverage-stripe-red": "status-red",
      "coverage-stripe-yellow": "status-yellow",
      "coverage-stripe-green": "status-green",
      "coverage-stripe-gray": "status-gray",
      "coverage-red-fg": "status-red",
      "coverage-yellow-fg": "status-yellow",
      "coverage-green-fg": "status-green",
    })) {
      expect(token(alias, scope) ?? token(alias, ":root")).toBe(
        `var(--${target})`,
      );
      expect(get(alias)).toBe(get(target));
    }
  });

  it("preserves the separate emphasis colors consumed by Inicio", () => {
    const expected =
      scope === ":root"
        ? ["#1b1b1f", "#ffffff", "#d4d4da"]
        : ["#4a4a56", "#ffffff", "#d4d4da"];
    expect(["emphasis-bg", "emphasis-fg", "emphasis-muted"].map(get)).toEqual(
      expected,
    );
  });

  it.each([
    ["text", "bg"],
    ["text", "panel"],
    ["muted", "bg"],
    ["muted", "panel"],
    ["accent", "bg"],
    ["accent", "panel"],
    ["primary-text", "primary-bg"],
    ["selection-fg", "selection-bg"],
    ["coverage-red-fg", "coverage-red-bg"],
    ["coverage-yellow-fg", "coverage-yellow-bg"],
    ["coverage-green-fg", "coverage-green-bg"],
    ["live-now-fg", "live-now-bg"],
    ["live-now-muted", "live-now-bg"],
    ["text", "live-next-bg"],
    ["muted", "live-next-bg"],
    ["live-tag-text", "live-next-tag"],
    ["live-nav", "bg"],
    ["live-nav", "wash"],
  ])("--%s text on --%s reaches WCAG AA (4.5:1)", (fg, bg) => {
    expect(contrast(get(fg), get(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["selection-bg", "wash"],
    ["control", "bg"],
    ["control", "panel"],
    ["control", "wash"],
    ["live-next-line", "panel"],
    ["live-next-line", "live-next-bg"],
    ["live-next-tag", "panel"],
    ["live-next-tag", "live-next-bg"],
    ["brand-next", "bg"],
    ["brand-next", "panel"],
    ["brand-next-on-ink", "emphasis-bg"],
  ])("--%s UI on --%s reaches WCAG AA (3:1)", (fg, bg) => {
    expect(contrast(get(fg), get(bg))).toBeGreaterThanOrEqual(3);
  });
});

// Owner, 31/12/2026 («se ve todo medio plano»): on the night theme a card has to
// show against the page, and the emphasis card against the other cards.
it("keeps the night page, its cards and the emphasis card apart", () => {
  const night = (name: string) => color(name, ".dark");
  expect(contrast(night("panel"), night("bg"))).toBeGreaterThanOrEqual(1.35);
  expect(contrast(night("emphasis-bg"), night("panel"))).toBeGreaterThanOrEqual(
    1.5,
  );
});

const css = readAppCss();
describe("floating layers (28/12/2026)", () => {
  // The same list sits in the light block, the dark one and the last one.
  const LAYERS = [
    ":where(dialog:not(.live-stage, .detail-sheet-side))",
    ".confirm-dialog",
    ".menu-content",
    ".overflow-menu-panel",
    ".schedule-filter-sheet",
  ];
  const last = tokens.slice(tokens.lastIndexOf(":where(dialog"));
  const layer = (name: string) =>
    last.match(new RegExp(`--${name}: (#[0-9a-f]{6});`))?.[1] ??
    color(name, ".dark");

  it("windows, menus and sheets take the dark tokens in both themes", () => {
    for (const selector of LAYERS)
      expect(tokens.split(selector).length - 1, selector).toBe(3);
    expect(contrast(layer("text"), layer("panel"))).toBeGreaterThan(15);
  });

  it.each(["text", "muted", "status-red", "status-yellow", "status-green"])(
    "--%s reads on the window and on the cards inside it",
    (name) => {
      for (const surface of ["panel", "bg", "wash"])
        expect(contrast(layer(name), layer(surface))).toBeGreaterThanOrEqual(
          4.5,
        );
    },
  );

  it.each([
    ["light", "#0c0c0f"],
    ["dark", "#4d4d58"],
  ])("the short notice reads in %s and its edge shows", (theme, bg) => {
    const own = theme === "light" ? token("toast-bg", ":root") : bg;
    expect(own).toBe(bg);
    for (const name of ["toast-fg", "toast-muted"])
      expect(contrast(color(name, ":root"), bg)).toBeGreaterThanOrEqual(4.5);
    for (const name of ["ok", "warn", "bad", "live"])
      expect(
        contrast(color(`overlay-${name}`, ":root"), bg),
        name,
      ).toBeGreaterThanOrEqual(3);
  });
});
it("defines spacing, text and status tokens for light and dark themes", () => {
  for (const token of [
    "--space-1",
    "--space-6",
    "--text-xs",
    "--text-sm",
    "--text-md",
  ])
    expect(block(":root")).toContain(`${token}:`);
  for (const theme of [":root", ".dark"] as const)
    for (const status of ["red", "yellow", "green", "gray"])
      expect(block(theme)).toContain(`--status-${status}:`);
});
it("keeps every font size at 14px or more and the type scale at four body steps plus two display steps", () => {
  expect(css.match(/font-size:\s*1[0-3]px/g) ?? []).toEqual([]);
  expect(token("text-xs", ":root")).toBe("var(--text-sm)");
  expect(block(":root")).toMatch(/--text-sm:\s*0?\.875rem/);
  expect(block(":root")).toMatch(/--text-md:\s*1rem/);
  expect(block(":root")).toMatch(
    /--text-xl:\s*min\(1\.75rem, max\(28px, 10vw\)\)/,
  );
  expect(block(":root")).toMatch(/--text-2xl:\s*(36px|2\.25rem)/);
});
it("text follows the phone's font size and never goes below the design size", () => {
  // Chrome for Android ignores the system font size unless the page opts in.
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  expect(layout).toMatch(/"text-scale":\s*"scale"/);
  // The floor: a phone set to small text keeps 14 and 16 px.
  expect(css).toMatch(/html\s*\{[^}]*font-size:\s*var\(--text-root\)/);
  expect(token("text-root", ":root")).toBe("max(16px, 100%)");
  // A size or a line height in px would stay behind while the rest grows.
  // Paper (print and the shared document) keeps its own fixed sizes.
  const fixed = [
    ...block(":root").matchAll(/--((?:text|leading)-[\w-]+):\s*[\d.]+px/g),
  ].map((match) => match[1]);
  expect(fixed.filter((name) => !/^text-doc-/.test(name))).toEqual([]);
});
it("defines a four-step line-height scale and uses no other unitless leading in titles", () => {
  for (const t of ["tight", "snug", "ui", "body"])
    expect(block(":root")).toContain(`--leading-${t}:`);
  expect(css).not.toMatch(/line-height:\s*1\.(16|45|6)\b/);
});
it("the calendar paints status from tokens, not hard-coded colors", () => {
  const calendar = readFileSync(
    "src/components/calendar/calendar-month.tsx",
    "utf8",
  );
  expect(calendar.match(/#[0-9a-fA-F]{6}\b/g) ?? []).toEqual([]);
  // Coverage color lives in the stylesheet, from the status tokens.
  expect(css).toMatch(
    /\.calendar-meeting\[data-coverage="red"\]\s*\{[^}]*var\(--status-red\)/,
  );
});
it("the app serves its own web font with system fallbacks", () => {
  const layout = readFileSync("src/app/layout.tsx", "utf8");
  expect(layout).toMatch(/from "next\/font\/google"/);
  expect(layout).toContain("Nunito_Sans");
  expect(css).toMatch(/font-family:\s*var\(--font-ui\);/);
  expect(tokens).toMatch(/--font-system:[^;]*sans-serif;/);
  expect(tokens).toContain("--font-nunito-sans");
});
it("the sidebar's public agenda link is a full touch target", () => {
  expect(css).toMatch(/\.sidebar-footer a\s*\{[^}]*min-height:\s*44px/);
});
it("components do not use Tailwind's 12px text either", async () => {
  const { execFileSync } = await import("node:child_process");
  let hits = "";
  try {
    hits = execFileSync("grep", ["-rlw", "--include=*.tsx", "text-xs", "src"], {
      encoding: "utf8",
    }).trim();
  } catch {
    // grep exits 1 when nothing matches.
  }
  expect(hits).toBe("");
});
it("draws button borders with the 3:1 control color, not the decorative line", () => {
  const rule = (selector: string) =>
    css.match(
      new RegExp(`^${selector.replace(".", "\\.")}\\s*\\{[^}]*\\}`, "m"),
    )?.[0] ?? "";
  for (const selector of [".button-outline", ".icon-button"])
    expect(rule(selector)).toMatch(/border(-color)?:[^;]*var\(--control\)/);
});
it("keeps the focus ring visible on the dark sidebar", () => {
  expect(css).toMatch(
    /\.sidebar\s+:focus-visible\s*\{[^}]*outline-color:\s*var\(--on-sidebar\)/,
  );
});
