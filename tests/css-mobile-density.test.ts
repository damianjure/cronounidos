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
