import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

describe("textarea baseline", () => {
  it("gives every bare textarea a visible border and background", () => {
    const rules = [...css.matchAll(/(?:^|\n)textarea\s*\{([^}]*)\}/g)].map((m) => m[1]).join("\n");
    expect(rules, "missing base textarea rule").not.toBe("");
    expect(rules).toMatch(/border:\s*1px solid var\(--control\)/);
    expect(rules).toMatch(/background:\s*var\(--bg\)/);
  });

  it("styles textareas inside .field like inputs", () => {
    expect(css).toMatch(/\.field textarea,\s*\n?\.field select|\.field select,\s*\n\.field textarea/);
  });
});
