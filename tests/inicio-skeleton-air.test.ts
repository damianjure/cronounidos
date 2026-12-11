import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/components/loading-watchdog", () => ({
  LoadingWatchdog: () => null,
}));
const { default: Loading } = await import("@/app/(interno)/inicio/loading");

// Old issue 6 (08/12/2026): while Inicio loads, the heading sat 56 px above
// the first card (24 margin + 32 gap); the real screen has 16. The skeleton
// now keeps the real air so nothing jumps.
it("marks the Inicio skeleton with its own spacing class", () => {
  expect(renderToStaticMarkup(createElement(Loading))).toMatch(
    /class="loading-region stack skeleton-inicio"/,
  );
});

it("gives it 16 under the heading and 32 between groups", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  expect(css).toContain(".loading-region.skeleton-inicio { gap: 0; }");
  expect(css).toContain(
    ".loading-region.skeleton-inicio > .page-heading { margin-bottom: var(--space-4); }",
  );
  expect(css).toContain(
    ".loading-region.skeleton-inicio > .page-heading ~ * + * { margin-top: var(--space-group); }",
  );
});
