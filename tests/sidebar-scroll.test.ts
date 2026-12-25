import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

// Desktop audit 2026-11-03 (A1): the fixed sidebar had no scroll, so the last
// menu items were unreachable on screens shorter than ~1000px.
const css = readAppCss();
const rule = (selector: string) =>
  css.match(
    new RegExp(
      `${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`,
    ),
  )?.[1] ?? "";

it("lets the sidebar menu scroll on its own", () => {
  const nav = rule(".sidebar nav");
  expect(nav).toMatch(/overflow-y:\s*auto/);
  expect(nav).toMatch(/min-height:\s*0/);
});
