import { expect, it } from "vitest";
import { cssValue } from "./helpers/css-rules";
import { readAppCss } from "./helpers/app-css";

const phone = /max-width:\s*700px/;

it("supporting text under a page title is small and tight", () => {
  expect(cssValue(".page-heading p", "font-size")).toBe("var(--text-sm)");
  expect(cssValue(".page-heading p", "margin-top")).toBe("var(--space-2)");
});

it("phones use the narrower page and panel gutters", () => {
  expect(cssValue(".main", "padding-inline", phone)).toBe("var(--space-4)");
  // Cards take 12 px at every width (DESIGN.md «Tarjetas», 22/12/2026).
  expect(cssValue(".panel", "padding")).toBe("var(--space-3)");
  expect(cssValue(".panel", "padding", phone)).toBeUndefined();
});

it("the editor timeline panel drops its own frame on phones (rows are the cards)", () => {
  expect(
    cssValue(
      ".shell:has(.editor-mobile-heading) .timeline-panel",
      "border",
      phone,
    ),
  ).toBe("0");
  expect(
    cssValue(
      ".shell:has(.editor-mobile-heading) .timeline-panel",
      "background",
      phone,
    ),
  ).toBe("transparent");
});

it("More is one grouped card with separators, not one card per link", () => {
  expect(cssValue(".more-links", "gap")).toBe("0");
  expect(cssValue(".more-links a", "border-top")).toBe("1px solid var(--line)");
  expect(cssValue(".more-group-title", "font-size")).toBe("var(--text-xs)");
});

it("headings inside panels leave only a small gap before their content", () => {
  expect(cssValue(".panel > h2", "margin-bottom")).toBe("var(--space-2)");
});

// T4-2: five tabs must fit at any text size; a long label gets an ellipsis
// instead of pushing «Más» off the screen (F8-04).
it("the bottom nav keeps five equal columns and wraps labels to two lines", () => {
  expect(cssValue(".bottom-nav", "grid-auto-columns")).toBe("minmax(0, 1fr)");
  expect(cssValue(".bottom-nav a", "min-width")).toBe("0");
  expect(cssValue(".bottom-nav-label", "min-width")).toBe("0");
  expect(cssValue(".bottom-nav-label", "overflow")).toBe("hidden");
  expect(cssValue(".bottom-nav-label", "white-space")).toBe("normal");
  // The old blanket nowrap on the link let the grid grow past the screen.
  expect(cssValue(".bottom-nav a", "white-space")).toBeUndefined();
});

// T4-4: editor at 133 % / 200 % zoom (F8-03, F8-05).
it("the editor title column can shrink and wraps only when a word cannot fit", () => {
  // The card (25/12/2026): the tile keeps its width, the title gives in.
  expect(readAppCss()).toContain(
    ".meeting-card > .page-heading-title:has(> .date-tile) { grid-template-columns: auto minmax(0, 1fr); }",
  );
  expect(cssValue(".editor-mobile-heading h1", "min-width")).toBe("0");
  expect(cssValue(".editor-mobile-heading h1", "overflow-wrap")).toBe(
    "anywhere",
  );
});
it("the header row wraps instead of cutting «Publicar» at large text", () => {
  expect(cssValue(".page-heading-actions", "grid-column")).toBe("2");
});
it("the Preparar / En vivo / Cierre selector never splits «En vivo»", () => {
  expect(readAppCss()).toMatch(
    /\.filter-pills\) > :is\(a, button\) \{[^}]*white-space: nowrap/,
  );
});

// T4-5: a ghost button gets a thin border and the same height as its siblings,
// but only inside dialogs and /mi-area rows; the global ghost is untouched.
it("ghost buttons get a thin border and a 44px height only in dialogs and /mi-area", () => {
  for (const sel of ['[role="alertdialog"] .button-ghost', ".mi-area-ghost"]) {
    expect(cssValue(sel, "border"), sel).toBe("1px solid var(--line)");
    expect(cssValue(sel, "min-height"), sel).toBe("44px");
  }
  expect(cssValue(".button-ghost", "border")).toBeUndefined();
});

// T4-6: «AHORA» stays on one line and the lead/lag badge is compact (F7-14).
it("the stage tag never wraps and the status badge is compact", () => {
  expect(cssValue(".live-stage .live-tag", "white-space")).toBe("nowrap");
  expect(cssValue(".live-stage .live-tag", "flex-shrink")).toBe("0");
  expect(cssValue(".live-stage-status", "min-height")).toBe("40px");
  expect(cssValue(".live-stage-status", "min-width")).toBe("0");
  // A long status wraps: it is never cut (owner, 10/12/2026 and 27/12/2026).
  expect(cssValue(".live-stage-status", "white-space")).toBe("normal");
  expect(cssValue(".live-stage-status", "overflow")).toBeUndefined();
  expect(cssValue(".live-stage-status", "text-overflow")).toBeUndefined();
  expect(cssValue(".live-stage-status[data-long]", "border-radius")).toBe(
    "var(--radius)",
  );
});
