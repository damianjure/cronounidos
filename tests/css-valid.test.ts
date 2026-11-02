import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import postcss from "postcss";

// Unit tests never compile the stylesheet, so a broken merge of globals.css
// (an unclosed block, a rule without its body) only showed up in `next build`.
const css = readFileSync("src/app/globals.css", "utf8");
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
