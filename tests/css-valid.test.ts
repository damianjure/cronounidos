import { expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import postcss from "postcss";
import { readAppCss } from "./helpers/app-css";

// Unit tests never compile the stylesheet, so a broken merge of globals.css
// (an unclosed block, a rule without its body) only showed up in `next build`.
const css = readAppCss();
it("globals.css parses as valid CSS", () => {
  expect(() => postcss.parse(css)).not.toThrow();
});
it("no rule in globals.css is left without declarations", () => {
  const empty: string[] = [];
  postcss.parse(css).walkRules((rule) => {
    if (!rule.nodes?.some((n) => n.type === "decl"))
      empty.push(`${rule.selector} @${rule.source?.start?.line}`);
  });
  expect(empty).toEqual([]);
});
it("no rule is nested inside another rule (a lost closing brace)", () => {
  // A merge that drops a "}" does not fail to parse: the browser nests the next
  // rules inside the open one and they silently stop applying.
  const nested: string[] = [];
  postcss.parse(css).walkRules((rule) => {
    if (rule.parent?.type === "rule")
      nested.push(
        `${rule.selector} in ${(rule.parent as postcss.Rule).selector}`,
      );
  });
  expect(nested).toEqual([]);
});
it("every part of src/app/styles/ is imported once by globals.css, in order", () => {
  // A part nobody imports builds fine and its rules silently disappear.
  const imported = [
    ...readFileSync("src/app/globals.css", "utf8").matchAll(
      /^@import "\.\/styles\/([^"]+)";$/gm,
    ),
  ].map((m) => m[1]);
  expect(imported).toEqual(readdirSync("src/app/styles").sort());
  expect(css).not.toContain('@import "./styles/');
});
