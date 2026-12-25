import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

const css = readAppCss();

it("the shell marks the live console and the bottom navigation hides there", () => {
  const shell = readFileSync("src/components/shell.tsx", "utf8");
  expect(shell).toMatch(/data-live=\{[^}]*"\/en-vivo\/"/);
  expect(css).toMatch(/\.shell\[data-live\] \.bottom-nav \{\s*display: none;/);
});

it("fixed bars in the live console no longer reserve room for the hidden navigation", () => {
  expect(css).toMatch(/\.shell\[data-live\] \{\s*--bottom-nav-h: 0px;/);
});

it("the console has its own labelled exit that works on a phone", () => {
  const live = readFileSync("src/components/live/live-console.tsx", "utf8");
  expect(live).toMatch(
    /<Link[^>]*className="button button-outline live-exit"[^>]*href="\/inicio"[^>]*>[^]*?Salir/,
  );
  expect(css).toMatch(
    /\.live-heading \.editor-toolbar \.button\.live-exit \{[^}]*width: auto/,
  );
});
