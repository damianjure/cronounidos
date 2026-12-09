import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { AccessDenied } from "@/components/access-denied";

// Old issue 5 (08/12/2026): «No tenés acceso» is a screen title, so it takes
// the h1 size (28, 36 from 768 px) instead of the 20 px of the 404 card.
it("marks the screen as access denied", () => {
  expect(renderToStaticMarkup(createElement(AccessDenied))).toMatch(
    /class="[^"]*empty-state-page access-denied"/,
  );
});

it("sizes its title like a page h1, after the 20 px card rule", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const card = css.lastIndexOf("\n.main.estandar .empty-state-page h1 {");
  const rule = css.lastIndexOf(
    ".main .empty-state-page.access-denied h1 { font-size: var(--text-xl); }",
  );
  expect(rule).toBeGreaterThan(card);
  expect(css.slice(rule)).toMatch(
    /@media \(min-width: 768px\) \{ \.main \.empty-state-page\.access-denied h1 \{ font-size: var\(--text-2xl\); \} \}/,
  );
});
