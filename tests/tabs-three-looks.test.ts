import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// DESIGN.md › Estándar de pantalla › «Pestañas y filtros»: the look follows what
// the control does. Three looks, each built once.
const css = readAppCss();
const block = css.slice(css.indexOf("/* Tabs and filters: three looks"));

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? files(join(dir, entry.name))
      : [join(dir, entry.name)],
  );

const LEGACY = [
  "admin-tabs",
  "directory-tabs",
  "folder-pills",
  "enlaces-tabs",
  "reunion-tabs",
  "coverage-tabs",
  "page-links",
  "calendar-filter",
  "meeting-tabs",
  "schedule-periods",
  "editor-tabs",
  "directory-pill",
];

describe("tabs and filters", () => {
  it("has one delimited block with the three looks", () => {
    expect(block).toMatch(/\.section-tabs \{[^}]*background: var\(--wash\)/);
    expect(block).toMatch(/\.view-tabs \{(?![^}]*background)[^}]*\}/);
    expect(block).toMatch(
      /\.filter-pills > :is\(a, button\) \{[^}]*border-radius: var\(--radius-pill\)/,
    );
  });

  it("is 44 px to the touch with 16 px above and below", () => {
    expect(block).toMatch(
      /:is\(\.section-tabs, \.view-tabs, \.filter-pills\) > :is\(a, button\) \{[^}]*min-height: var\(--size-touch\)/,
    );
    expect(block).toMatch(
      /:is\(\.section-tabs, \.view-tabs, \.filter-pills\) \{[^}]*margin-block: var\(--space-4\)/,
    );
  });

  it("fills the selected item of every look", () => {
    expect(block).toMatch(
      /\[aria-current\],\s*\[aria-selected="true"\],\s*\[aria-pressed="true"\]\) \{[^}]*background: var\(--selection-bg\);[^}]*color: var\(--selection-fg\)/,
    );
  });

  it("covers the fields that scroll under the tabs of «Editar actividad»", () => {
    const sheet = '.detail-sheet[aria-label="Editar actividad"] ';
    const rule = (selector: string) => {
      const start = css.lastIndexOf(`${sheet}${selector} {`);
      expect(start, selector).toBeGreaterThan(-1);
      return css.slice(start, css.indexOf("}", start));
    };
    const strip = rule(".detail-section-nav");
    expect(strip).toContain("position: sticky;");
    expect(strip).toContain("background: var(--panel);");
    expect(strip).toContain("box-shadow: 0 var(--space-2) 0 var(--panel);");
    // A focused field never stops behind the strip.
    expect(rule(".detail-sheet-body")).toContain("scroll-padding-top:");
  });

  it.each(LEGACY)("no longer uses %s", (name) => {
    const used = new RegExp(`(?<![\\w/-])\\.?${name}(?![\\w-])`);
    const offenders = files("src").filter((file) => {
      const text = readFileSync(file, "utf8");
      if (file.endsWith(".css"))
        return new RegExp(`\\.${name}(?![\\w-])`).test(text);
      // File names and imports keep their names; only class names count.
      return [...text.matchAll(/className=(?:"([^"]*)"|\{[^}]*\})/g)].some(
        (match) => used.test(match[0]),
      );
    });
    expect(offenders).toEqual([]);
  });
});
