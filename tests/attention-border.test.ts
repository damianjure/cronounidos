import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Owner, 10/12/2026: whatever still needs a person (an unread note, a request
// waiting for an answer, a notice to decide or unread) gets the whole card
// outlined in the accent, 2 px (the 1 px border plus a 1 px inner ring so the
// layout does not move), never a colored side bar. Read or answered cards go
// back to the normal edge (DESIGN.md › Estado).
const css = readFileSync("src/app/globals.css", "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);
const blockFor = (selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter((m) => m[1].split(",").some((s) => s.trim() === selector))
    .map((m) => m[2])
    .join("\n");

const NEEDS_ATTENTION = [
  ".notice-item.notice-decide",
  ".main.estandar .notice-item.notice-decide",
  ".notice-item.unread",
  ".main.estandar .notice-item.unread",
  ".note-cards .note-card[data-unread]",
  ".request-item[data-attention]",
];

describe("card that needs attention", () => {
  for (const selector of NEEDS_ATTENTION) {
    it(`${selector} is outlined in the accent, 2 px, without a side bar`, () => {
      const body = blockFor(selector);
      expect(body).toMatch(/border-color:\s*var\(--accent\)/);
      expect(body).toMatch(/box-shadow:\s*inset 0 0 0 1px var\(--accent\)/);
      expect(body).not.toMatch(/border-(inline-start|left)/);
    });
  }

  it("read cards keep the plain 1 px edge, with no 3 px bar on note cards", () => {
    const base = blockFor(".note-cards .note-card");
    expect(base).toMatch(/border:\s*1px solid var\(--line\)/);
    expect(base).not.toMatch(/border-left/);
  });

  it("an unread notice no longer draws the dot and the extra left padding", () => {
    expect(css).not.toMatch(/\.notice-item\.unread::before/);
    expect(css).not.toMatch(/\.panel\.notice-item\.unread\s*\{/);
  });
});
