import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { MonthCoverage } from "@/components/meeting-views";

// DECISIONS 21/12/2026: «Cobertura del mes» ofrece un solo acceso, «Cobertura»,
// solo a quien puede ver la cobertura; conserva el mes.
const render = (show: boolean) =>
  renderToStaticMarkup(
    createElement(MonthCoverage, { month: "2029-11", show }),
  );

it("offers one «Cobertura» link with the month, under «Cobertura del mes»", () => {
  const html = render(true);
  expect(html).toContain('aria-label="Cobertura del mes"');
  expect(html).toContain(">Cobertura del mes<");
  // A link to another page is a list row with an arrow, not a tab.
  expect(html).toContain('class="tap-row"');
  expect(html).toContain('href="/cobertura?month=2029-11"');
  expect(html).toContain("<strong>Cobertura</strong>");
  expect(html).not.toContain("Puestos");
  expect(html).not.toContain("Personas");
  expect(html.match(/<a /g)).toHaveLength(1);
});

it("shows nothing to a role that cannot view coverage", () => {
  expect(render(false)).toBe("");
});
