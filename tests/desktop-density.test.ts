import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// Audit 2026-11-03 (M8, M3): visitors got an empty 244px gutter for a sidebar
// they do not have, and pending accounts took three lines each on desktop.
const css = readFileSync("src/app/globals.css", "utf8");

it("reserves the sidebar gutter only when the sidebar exists", () => {
  expect(css).toContain(
    '.shell:not(.guest-shell):not([data-preview="mobile"]) {\n    padding-left: 244px;',
  );
  expect(css).not.toMatch(
    /\.shell:not\(\[data-preview="mobile"\]\) \{\s*padding-left: 244px/,
  );
});

it("lays pending accounts out in one row on desktop", () => {
  const rule = css.match(/\.member-list \.member-row \{([^}]*)\}/)?.[1] ?? "";
  expect(rule).toContain("display: grid");
  expect(rule).toContain("grid-template-columns: minmax(0, 1fr) auto");
  const page = readFileSync(
    "src/app/(interno)/administracion/personas/page.tsx",
    "utf8",
  );
  expect(page).toContain('className="member-row"');
});
