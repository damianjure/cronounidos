import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Owner, 09/12/2026: notices that need a decision get the whole card outlined
// in the accent, never a colored side bar (DESIGN.md › Estado).
const css = readFileSync("src/app/globals.css", "utf8");
const rules = css.match(/\.notice-item\.notice-decide\s*\{[^}]*\}/g) ?? [];

describe("notice that needs a decision", () => {
  it("outlines the whole card in the accent", () => {
    expect(rules.some((r) => /border-color:\s*var\(--accent\)/.test(r))).toBe(
      true,
    );
  });
  // Phone check 09/12/2026: «.main.estandar .panel» set the card edge color
  // and hid the accent; the rule must win inside the screen standard too.
  it("still shows the accent inside the screen standard", () => {
    expect(css).toMatch(
      /\.main\.estandar \.notice-item\.notice-decide\s*\{[^}]*border-color:\s*var\(--accent\)/,
    );
  });
  it("has no side bar", () => {
    expect(rules.join("\n")).not.toMatch(/border-(inline-start|left)/);
  });
});
