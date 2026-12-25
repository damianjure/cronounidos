import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cssValue } from "./helpers/css-rules";
import { readAppCss } from "./helpers/app-css";

// DESIGN.md «Estándar de pantalla», rules 5 to 7 (approved 22/12/2026).
const css = readAppCss();
const MAIN = ":where(.main:not(:has([data-force-dark])))";
const CARD = `:where(.main:not(:has([data-force-dark])) :is(.panel, .home-next, .account-card, .account-cover)) h2`;

const sources = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(path) ? [path] : [];
  });

describe("one title scale", () => {
  it.each([
    [`${MAIN} h2`, "var(--text-section)", "var(--weight-heavy)"],
    [`${MAIN} h3`, "var(--text-md)", "var(--weight-strong)"],
    [CARD, "var(--text-md)", "var(--weight-bold)"],
    [".panel > h3:first-child", "var(--text-md)", "var(--weight-bold)"],
    [".empty-state > h2", "var(--text-section)", "var(--weight-heavy)"],
  ])("%s", (selector, size, weight) => {
    expect(cssValue(selector, "font-size")).toBe(size);
    expect(cssValue(selector, "font-weight")).toBe(weight);
  });
});

describe("one status pill family", () => {
  it("is round, 24 px high, 14/600 and gray without a tone", () => {
    expect(cssValue(".st", "border-radius")).toBe("var(--radius-pill)");
    expect(cssValue(".st", "line-height")).toBe("var(--leading-pill)");
    expect(cssValue(".st", "padding")).toBe("var(--pill-padding)");
    expect(cssValue(".st", "font-size")).toBe("var(--text-sm)");
    expect(cssValue(".st", "font-weight")).toBe("var(--weight-strong)");
    expect(cssValue(".st", "background")).toBe("var(--status-neutral-bg)");
  });

  it("leaves the old families only where the live screens use them", () => {
    const live = /components[/\\]live[/\\]/;
    const old = sources("src")
      .filter((path) => !live.test(path))
      .filter((path) =>
        /className=[^\n]*(?<![\w-])(pill|coverage-badge)(?![\w-])/.test(
          readFileSync(path, "utf8"),
        ),
      );
    expect(old).toEqual([]);
    expect(css).not.toContain(".coverage-badge");
    // Every `.pill` selector left in the stylesheet is scoped to live.
    for (const selector of css.match(/[^{}\n]*\.pill(?![\w-])[^{}]*(?=\{)/g) ??
      [])
      expect(selector).toMatch(/live|data-force-dark/);
  });
});

describe("one card measure", () => {
  it.each([".panel", ".home-next", ".account-card", ".directory-team-card"])(
    "%s has 12 px of padding",
    (selector) => {
      expect(cssValue(selector, "padding")).toBe("var(--space-3)");
    },
  );

  it("gives only the empty state more air, top and bottom", () => {
    expect(cssValue(".empty.empty-state", "padding")).toBe(
      "var(--space-5) var(--space-3)",
    );
  });

  it("separates sibling cards by 8 px", () => {
    expect(
      cssValue(
        ".main > :is(.panel, .home-next) + :is(.panel, .home-next)",
        "margin-top",
      ),
    ).toBe("var(--space-2)");
  });
});
