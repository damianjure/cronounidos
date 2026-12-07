import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// The display mode is only known after hydration, so on desktop the month first
// rendered as on a phone and then moved (CLS 0.17). The desktop layout follows
// the same media query as the sidebar instead.
const css = readFileSync("src/app/globals.css", "utf8");
const month = readFileSync(
  "src/components/calendar/calendar-month.tsx",
  "utf8",
);

it("the month and the selected day sit side by side from the first paint", () => {
  expect(css).not.toContain(
    ".calendar-month-layout:not(.calendar-month-mobile)",
  );
  const wide = css.slice(
    css.indexOf(
      "@media (min-width: 1200px) and (hover: hover) and (pointer: fine)",
    ),
  );
  expect(wide.slice(0, wide.indexOf("\n}\n"))).toMatch(
    /\.shell:not\(\[data-preview="mobile"\]\) \.calendar-month-layout \{\s*grid-template-columns: minmax\(0, 1fr\) minmax\(240px, 300px\);/,
  );
});

it("the day picker is always rendered and only shown on desktop by CSS", () => {
  expect(month).not.toMatch(/\{!mobile && \(\s*<label className="field">/);
  expect(css).toMatch(/\.calendar-selected-day > \.field \{\s*display: none;/);
  expect(css).toMatch(
    /\.shell:not\(\[data-preview="mobile"\]\) \.calendar-selected-day > \.field \{\s*display: grid;/,
  );
});
