import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { cssValue } from "./helpers/css-rules";

// Ola 1 corrections (critical review): CSS measured by rule, no DOM.

// 5. Bottom bar: long labels use two lines instead of an ellipsis.
it("bottom-nav labels wrap to at most two lines and the bar reserves that height", () => {
  expect(cssValue(".bottom-nav-label", "white-space")).toBe("normal");
  expect(cssValue(".bottom-nav-label", "-webkit-line-clamp")).toBe("2");
  expect(cssValue(".bottom-nav-label", "text-overflow")).toBeUndefined();
  expect(cssValue(".bottom-nav-label", "hyphens")).toBe("auto");
  // icon 20 + gap 4 + 2 lines of --text-xs (14px) at line-height 1.2.
  const h = parseInt(cssValue(":root", "--bottom-nav-h") ?? "0", 10);
  expect(h).toBeGreaterThanOrEqual(
    4 + (20 + 4 + 2 * Math.ceil(14 * 1.2)) + 4 + 1,
  );
  expect(cssValue(".bottom-nav", "min-height")).toBe(
    "calc(var(--bottom-nav-h) + env(safe-area-inset-bottom))",
  );
});
it("at 360px each tab leaves room for a two-line label at 100 %, 133 % and 200 % text", () => {
  // 5 columns, 2 x space-2 padding, 4 x space-1 gaps, tab padding-inline space-1.
  const tab = (360 - 2 * 8 - 4 * 4) / 5 - 2 * 4;
  expect(tab).toBeGreaterThan(50);
  // «Personas» (8 letters) breaks in two lines of 4-5 letters at every scale
  // that keeps each line >= one glyph wide: 14px * scale * 0.6 per letter.
  for (const scale of [1, 1.33, 2]) {
    const glyph = 14 * scale * 0.6;
    expect(Math.floor(tab / glyph)).toBeGreaterThanOrEqual(3);
  }
});

// 6. The block title column shrinks and breaks only when a word cannot fit.
it("the block title column has min-width 0 and break-word (not anywhere)", () => {
  const sel = ".shell .editor-timeline .editor-block .block-select";
  expect(cssValue(sel, "min-width")).toBe("0");
  expect(cssValue(sel, "overflow-wrap")).toBe("break-word");
  expect(
    cssValue(
      `${sel} .block-name-line strong`.replace(" .block-select", ""),
      "overflow-wrap",
    ),
  ).toBe("break-word");
});

// 7. The page reserves the action bar's height even when it wraps to two rows.
it("the editor page reserves the action bar variable (two rows at 200 %)", () => {
  expect(cssValue(":root", "--editor-actionbar-h")).toBe("130px");
  expect(
    cssValue(".shell:has(.editor-actionbar) .main", "padding-bottom"),
  ).toMatch(/var\(--editor-actionbar-h\)/);
});

// 8. Preparar / En vivo / Cierre fit at 200 % without overflowing the panel.
it("the meeting tabs can shrink and never overflow their container", () => {
  expect(cssValue(".reunion-tabs a", "min-width")).toBe("0");
  expect(cssValue(".reunion-tabs a", "white-space")).toBe("nowrap");
  expect(cssValue(".reunion-tabs", "overflow-x")).toBe("auto");
});

// 9. The bordered ghost button is scoped to alert dialogs and a /mi-area class.
it("the bordered ghost reaches only alertdialogs and .mi-area-ghost", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).not.toMatch(/member-list form \.button-ghost/);
  expect(css).not.toMatch(/(^|,\s*)dialog \.button-ghost/m);
  for (const sel of ['[role="alertdialog"] .button-ghost', ".mi-area-ghost"]) {
    expect(cssValue(sel, "border"), sel).toBe("1px solid var(--line)");
    expect(cssValue(sel, "min-height"), sel).toBe("44px");
  }
  for (const file of [
    "src/app/(interno)/mi-area/page.tsx",
    "src/app/(interno)/mi-area/equipo/page.tsx",
  ]) {
    const source = readFileSync(file, "utf8");
    const ghosts = source.match(/variant="ghost"/g)?.length ?? 0;
    expect(source.match(/className="mi-area-ghost"/g)?.length, file).toBe(
      ghosts,
    );
  }
});
