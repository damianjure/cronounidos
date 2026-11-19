import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// F1-02: a class-level `display: grid` overrides the browser's `display: none`
// for a closed native <dialog>, so the team-request dialog was always visible.
const css = readFileSync("src/app/globals.css", "utf8").replace(
  /\/\*[\s\S]*?\*\//g,
  "",
);

type Rule = { selector: string; display: string | null; order: number };

// Flat list of rules (media queries flattened, which is conservative here).
const rules: Rule[] = [];
let order = 0;
for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const display = /(?:^|;|\s)display\s*:\s*([^;]+)/.exec(m[2])?.[1].trim();
  for (const selector of m[1].split(",")) {
    rules.push({
      selector: selector.trim(),
      display: display ?? null,
      order: order++,
    });
  }
}

// Effective `display` of a node via the cascade (specificity, then order).
// `matches` returns the specificity if the selector matches the node, else 0.
function effectiveDisplay(matches: (selector: string) => number) {
  let best: { spec: number; order: number; display: string } | null = null;
  for (const r of rules) {
    const spec = matches(r.selector);
    if (!spec || !r.display) continue;
    if (
      !best ||
      spec > best.spec ||
      (spec === best.spec && r.order > best.order)
    ) {
      best = { spec, order: r.order, display: r.display };
    }
  }
  return best?.display;
}

const closedDialog = (s: string) => {
  if (s === ".team-request-dialog") return 10;
  if (s === ".team-request-dialog:not([open])") return 20;
  return 0;
};
const openDialog = (s: string) => {
  if (s === ".team-request-dialog") return 10;
  if (s === ".team-request-dialog[open]") return 20;
  return 0;
};
const alertDialog = (s: string) => (s === ".confirm-dialog" ? 10 : 0);

describe("team request dialog visibility", () => {
  it("does not display a closed native dialog", () => {
    expect(effectiveDisplay(closedDialog)).toBe("none");
  });

  it("keeps the open native dialog as a grid", () => {
    expect(effectiveDisplay(openDialog)).toBe("grid");
  });

  it("keeps the Radix confirm dialog as a grid", () => {
    expect(effectiveDisplay(alertDialog)).toBe("grid");
  });
});
