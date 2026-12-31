import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { cssValue } from "./helpers/css-rules";

// The rule and its one list live in 01-base.css (DESIGN.md › Íconos).
const base = readFileSync("src/app/styles/01-base.css", "utf8");
const [, strong] = base.match(
  /:is\(([^{}]*)\) \.lucide \{\s*stroke-width: var\(--icon-stroke-strong\);/,
)!;

it.each([
  ".button",
  ".st",
  ".tap-row-icon",
  ".team-dot",
  ".capsule",
  ".back-link",
  ".section-tabs",
  ".add-sheet-option",
  '.bottom-nav a[aria-current="page"]',
  '.sidebar nav a[aria-current="page"]',
])("the icon beside the bold label of %s is thick", (selector) => {
  expect(strong.split(",").map((s) => s.trim())).toContain(selector);
});

it("the arrow at the end of a row stays thin, after the list", () => {
  const thin = base.search(
    /\.lucide-chevron-right \{\s*stroke-width: var\(--icon-stroke\);/,
  );
  expect(thin).toBeGreaterThan(base.indexOf(strong));
});

it("no icon sets its own stroke: the list wins and the prop does nothing", () => {
  const files = execFileSync("git", ["ls-files", "src/*.tsx"], {
    encoding: "utf8",
  })
    .trim()
    .split("\n");
  // Own drawings, not icons of the library.
  const drawings = /(brand-logo|brand-image|song-provider-icon)\.tsx$/;
  expect(
    files.filter(
      (f) =>
        !drawings.test(f) && readFileSync(f, "utf8").includes("strokeWidth"),
    ),
  ).toEqual([]);
});

it("the bottom bar marks the current page in ink, and its number still shows", () => {
  const current = '.bottom-nav a[aria-current="page"]';
  expect(cssValue(current, "background")).toBe("var(--selection-bg)");
  expect(cssValue(current, "color")).toBe("var(--selection-fg)");
  expect(cssValue(`${current} .nav-count`, "background")).toBe(
    "var(--selection-fg)",
  );
  expect(cssValue(`${current} .nav-count`, "color")).toBe(
    "var(--selection-bg)",
  );
  const live = '.bottom-nav a[data-live-link][aria-current="page"]';
  expect(cssValue(live, "background")).toBe("var(--live-now-bg)");
  expect(cssValue(live, "color")).toBe("var(--live-now-fg)");
});
