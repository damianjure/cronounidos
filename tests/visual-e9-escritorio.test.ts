import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// E9 · desktop: the emphasis card buttons keep their own width at 1024 px and
// up; on a phone they still stack at full width (.main .answer-stack).
const css = readFileSync("src/app/globals.css", "utf8");

describe("emphasis card buttons on desktop", () => {
  const block =
    css.match(
      /@media \(min-width: 1024px\) \{\s*\.main \.emphasis-card \.home-step-actions\.answer-stack[\s\S]*?\n\}/,
    )?.[0] ?? "";

  it("stops stretching the buttons across the card from 1024 px", () => {
    expect(block).toContain("display: flex");
    expect(block).toContain("flex: 0 0 auto");
    expect(block).toContain("width: auto; min-width: 12rem");
  });

  it("keeps the full-width stack on phones", () => {
    expect(css).toContain(
      ".main .answer-stack .button { width: 100%; min-height: 44px; justify-content: center; }",
    );
  });
});
