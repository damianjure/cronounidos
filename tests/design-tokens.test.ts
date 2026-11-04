import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { designTokens } from "@/lib/design-tokens";

// src/app/tokens.css is the design system's source of truth: colors live there
// and everything else references them by name.
const TOKENS = "src/app/tokens.css";
const MIRROR = "src/lib/design-tokens.ts";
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
function token(name: string, scope: ":root" | ".dark") {
  const start = tokens.indexOf(scope === ":root" ? ":root," : ".dark {");
  const block = tokens.slice(start, tokens.indexOf("}", start));
  return block.match(new RegExp(`--${name}:\\s*([^;]+);`))?.[1].trim();
}

describe("design tokens", () => {
  it("keeps every color literal in tokens.css", () => {
    const offenders = [
      ...files("src", /\.css$/).filter((f) => f !== TOKENS),
      ...files("src", /\.(ts|tsx)$/).filter((f) => f !== MIRROR),
    ].flatMap((file) =>
      code(readFileSync(file, "utf8"))
        .split("\n")
        .flatMap((line, i) =>
          COLOR.test(line) ? [`${file}:${i + 1}: ${line.trim()}`] : [],
        ),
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
    // next/font injects --font-sans at runtime.
    const missing = [...used].filter(
      (v) => !defined.has(v) && v !== "--font-sans",
    );
    expect(missing).toEqual([]);
  });

  it("mirrors the values JavaScript needs", () => {
    expect(token("bg", ":root")).toBe(designTokens.background.light);
    expect(token("bg", ".dark")).toBe(designTokens.background.dark);
    expect(token("browser-chrome", ":root")).toBe(designTokens.browserChrome);
    expect(token("paper", ":root")).toBe(designTokens.paper);
  });
});

const css = readFileSync("src/app/globals.css", "utf8");
const block = (selector: ":root" | ".dark") => {
  const start = tokens.indexOf(selector === ":root" ? ":root," : ".dark {");
  return tokens.slice(start, tokens.indexOf("}", start));
};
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
  expect(block(":root")).toMatch(/--text-xs:\s*14px/);
  expect(block(":root")).toMatch(/--text-sm:\s*14px/);
  expect(block(":root")).toMatch(/--text-xl:\s*(28px|1\.75rem)/);
  expect(block(":root")).toMatch(/--text-2xl:\s*(36px|2\.25rem)/);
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
  expect(css).toMatch(/font-family:\s*var\(--font-sans\),[^;]*sans-serif/);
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
