import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const tokens = readFileSync("src/app/tokens.css", "utf8");

describe("fluidity, third batch (animations)", () => {
  it("has a fade token of 150 ms", () => {
    expect(tokens).toMatch(/--duration-fade: 150ms;/);
  });

  it("fades in what opens inside a fold, only opacity", () => {
    expect(css).toMatch(/@keyframes fade-in \{ from \{ opacity: 0; \} \}/);
    expect(css).toMatch(
      /details\[open\]:not\([^)]*\.live-stage \*\) > :not\(summary\) \{\n {2}animation: fade-in var\(--duration-fade\) var\(--ease-out\) backwards;/,
    );
  });

  it("keeps matrices, tables and En vivo still", () => {
    expect(css).toMatch(
      /details\[open\]:not\([^)]*\.coverage-table-scroll \*, table \*/,
    );
  });

  it("turns every new animation off with reduced motion", () => {
    expect(css).toMatch(
      /prefers-reduced-motion: reduce\) \{\n {2}details\[open\] > :not\(summary\) \{ animation: none; \}/,
    );
  });
});
