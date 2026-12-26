import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// Audit 2026-11-03 (M8, M3): visitors got an empty 244px gutter for a sidebar
// they do not have, and pending accounts took three lines each on desktop.
const css = readAppCss();

it("reserves the sidebar gutter only when the sidebar exists", () => {
  // Every rule that sets the gutter must skip visitors: a later rule used to
  // override the first one and keep 248px of empty space on public pages.
  const gutters = [
    ...css.matchAll(
      /(\.shell[^{,]*)\{\s*padding-left:\s*var\(--size-sidebar\)/g,
    ),
  ].map((match) => match[1]);
  expect(gutters.length).toBeGreaterThan(0);
  for (const selector of gutters) {
    expect(selector).toContain(":not(.guest-shell)");
    expect(selector).toContain(":not(.auth-shell)");
  }
});

it("lays pending accounts out in one row on desktop", () => {
  const rule = css.match(/\.member-list \.member-row \{([^}]*)\}/)?.[1] ?? "";
  expect(rule).toContain("display: grid");
  expect(rule).toContain("grid-template-columns: minmax(0, 1fr) auto");
  const page = readFileSync("src/components/personas/por-aprobar.tsx", "utf8");
  // Pending and unlinked accounts share the one row component and its layout.
  expect(page.match(/className="member-row"/g)).toHaveLength(1);
});

it("the live pre-start notice spans the full width instead of the 65ch paragraph cap", () => {
  const rule = css.match(/\.live-prestart \{([^}]*)\}/)?.[1] ?? "";
  expect(rule).toContain("max-width:none");
});

it("desktop /mas hides the groups the sidebar already lists", () => {
  const page = readFileSync("src/app/mas/page.tsx", "utf8");
  expect(page).toContain('className="more-in-sidebar"');
  expect(css).toMatch(
    /\.shell:not\(\[data-preview="mobile"\]\) \.more-in-sidebar\s*\{\s*display:\s*none/,
  );
});
