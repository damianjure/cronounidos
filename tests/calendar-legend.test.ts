import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { CalendarLegend } from "@/components/calendar/calendar-month";
it("the legend is always visible and explains each color with text", () => {
  const html = renderToStaticMarkup(createElement(CalendarLegend));
  expect(html).not.toContain("<details");
  expect(html).toContain('aria-label="Cómo leer los indicadores"');
  for (const text of [
    "Sin puestos",
    "Menos de 60%",
    "60–89% o falta un crítico",
    "90% o más y críticos confirmados",
    "Mitad izquierda: cobertura · mitad derecha: tipo de reunión",
  ])
    expect(html).toContain(text);
  for (const token of ["gray", "red", "yellow", "green"])
    expect(html).toContain(`var(--status-${token})`);
});
