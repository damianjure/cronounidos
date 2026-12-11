import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { MonthCoverage } from "@/components/meeting-views";

// DECISIONS 10/12/2026: «Debajo del selector, «Cobertura del mes» ofrece
// «Puestos» y «Personas» a un toque, mostrando solo los accesos que
// corresponden al rol. Cada acceso conserva el mes y abre la matriz existente.»
const render = (showPuestos: boolean, showPersonas: boolean) =>
  renderToStaticMarkup(
    createElement(MonthCoverage, {
      month: "2029-11",
      showPuestos,
      showPersonas,
    }),
  );

it("offers Puestos and Personas with the month, under «Cobertura del mes»", () => {
  const html = render(true, true);
  expect(html).toContain('aria-label="Cobertura del mes"');
  expect(html).toContain(">Cobertura del mes<");
  expect(html).toContain('href="/cobertura?month=2029-11">Puestos<');
  expect(html).toContain('href="/cobertura/personas?month=2029-11">Personas<');
});

it("shows only the accesses the role has", () => {
  const html = render(true, false);
  expect(html).toContain(">Puestos<");
  expect(html).not.toContain(">Personas<");
  expect(render(false, false)).toBe("");
});
