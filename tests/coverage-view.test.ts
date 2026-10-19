import { expect, it, vi } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CoverageMatrix } from "@/components/coverage-matrix";
import type { MatrixRow } from "@/lib/staffing/coverage";
vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.ComponentProps<"a">) =>
    React.createElement("a", props, children),
}));
const meeting = { id: "m1", title: "Celebración ficticia", date: "2026-10-25" };
const row: MatrixRow = {
  meetingId: "m1",
  teamId: "t1",
  teamName: "Técnica",
  roleId: "r1",
  roleName: "Audio",
  priority: "critical",
  status: null,
};
it("matriz desktop/mobile presenta leyenda textual y crítico faltante sin datos personales", () => {
  const html = renderToStaticMarkup(
    React.createElement(CoverageMatrix, { meetings: [meeting], rows: [row] }),
  );
  expect(html).toContain('scope="col"');
  expect(html).toContain('scope="row"');
  expect(html).toContain('data-coverage="red"');
  expect(html).toContain("0/1 confirmados · Falta crítico");
  expect(html).toContain("Cobertura de la reunión seleccionada");
  expect(html).toContain("≥90% y críticos confirmados");
  expect(html).toContain("/cronograma/m1/ver");
  expect(html).not.toContain("/cronograma/m1/editar");
});
it("sin reuniones no dibuja tabla ni selector vacío", () => {
  const html = renderToStaticMarkup(
    React.createElement(CoverageMatrix, { meetings: [], rows: [] }),
  );
  expect(html).toContain("No hay reuniones");
  expect(html).not.toContain("<table");
  expect(html).not.toContain("<select");
});
it("reunión sin puestos se explica sin dividir por cero", () => {
  const html = renderToStaticMarkup(
    React.createElement(CoverageMatrix, { meetings: [meeting], rows: [] }),
  );
  expect(html).toContain("No hay puestos configurados");
  expect(html).not.toContain("NaN");
});
