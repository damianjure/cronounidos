import { expect, it } from "vitest";
import { cssValue } from "./helpers/css-rules";

const phone = /max-width:\s*700px/;

it("supporting text under a page title is small and tight", () => {
  expect(cssValue(".page-heading p", "font-size")).toBe("var(--text-sm)");
  expect(cssValue(".page-heading p", "margin-top")).toBe("var(--space-2)");
});

it("phones use the narrower page and panel gutters", () => {
  expect(cssValue(".main", "padding-inline", phone)).toBe("var(--space-4)");
  expect(cssValue(".panel", "padding", phone)).toBe("var(--space-4)");
});

it("the editor timeline panel drops its own frame on phones (rows are the cards)", () => {
  expect(
    cssValue(".shell:has(.editor-actionbar) .timeline-panel", "border", phone),
  ).toBe("0");
  expect(
    cssValue(
      ".shell:has(.editor-actionbar) .timeline-panel",
      "background",
      phone,
    ),
  ).toBe("transparent");
});

it("the editor action bar keeps its labels on one line and is tighter", () => {
  expect(cssValue(".editor-actionbar > button", "white-space")).toBe("nowrap");
  expect(cssValue(".editor-actionbar", "padding")).toBe(
    "var(--space-2) var(--space-4)",
  );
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
it("the bottom nav keeps five equal columns and ellipsizes labels", () => {
  expect(cssValue(".bottom-nav", "grid-auto-columns")).toBe("minmax(0, 1fr)");
  expect(cssValue(".bottom-nav a", "min-width")).toBe("0");
  expect(cssValue(".bottom-nav-label", "min-width")).toBe("0");
  expect(cssValue(".bottom-nav-label", "overflow")).toBe("hidden");
  expect(cssValue(".bottom-nav-label", "text-overflow")).toBe("ellipsis");
  expect(cssValue(".bottom-nav-label", "white-space")).toBe("nowrap");
  // The old blanket nowrap on the link let the grid grow past the screen.
  expect(cssValue(".bottom-nav a", "white-space")).toBeUndefined();
});

// T4-4: editor at 133 % / 200 % zoom (F8-03, F8-05).
it("the editor title column can shrink and wraps only when a word cannot fit", () => {
  expect(cssValue(".editor-mobile-heading", "grid-template-columns")).toBe(
    "minmax(0, 1fr)",
  );
  expect(cssValue(".editor-mobile-heading h1", "min-width")).toBe("0");
  expect(cssValue(".editor-mobile-heading h1", "overflow-wrap")).toBe(
    "anywhere",
  );
});
it("«Guardar ahora» and «Publicar» wrap onto their own 44px+ rows instead of being cut", () => {
  expect(cssValue(".editor-actionbar", "flex-wrap")).toBe("wrap");
  expect(cssValue(".editor-actionbar > button", "min-width")).toBe(
    "max-content",
  );
  const height = cssValue(".editor-actionbar > button", "min-height") ?? "0";
  expect(parseInt(height, 10)).toBeGreaterThanOrEqual(44);
});
it("the Preparar / En vivo / Cierre selector never splits «En vivo»", () => {
  expect(cssValue(".reunion-tabs a", "white-space")).toBe("nowrap");
});

// T4-5: a ghost button gets a thin border and the same height as its siblings,
// but only inside dialogs and /mi-area rows; the global ghost is untouched.
it("ghost buttons get a thin border and a 44px height only in dialogs and /mi-area", () => {
  for (const sel of [
    "dialog .button-ghost",
    '[role="alertdialog"] .button-ghost',
    ".main:not(:has(.home-next)) .member-list form .button-ghost",
  ]) {
    expect(cssValue(sel, "border"), sel).toBe("1px solid var(--line)");
    expect(cssValue(sel, "min-height"), sel).toBe("44px");
  }
  expect(cssValue(".button-ghost", "border")).toBeUndefined();
});

// T4-6: «AHORA» stays on one line and the lead/lag badge is compact (F7-14).
it("the stage tag never wraps and the status badge is compact", () => {
  expect(cssValue(".live-stage .live-tag", "white-space")).toBe("nowrap");
  expect(cssValue(".live-stage .live-tag", "flex-shrink")).toBe("0");
  expect(cssValue(".live-stage-status", "font-size")).toBe("var(--text-md)");
  expect(cssValue(".live-stage-status", "min-width")).toBe("0");
  expect(cssValue(".live-stage-status", "white-space")).toBe("nowrap");
  expect(cssValue(".live-stage-status", "text-overflow")).toBe("ellipsis");
});
