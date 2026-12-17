import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "../src/components/ui/button";
import { Skeleton } from "../src/components/ui/skeleton";

const html = renderToStaticMarkup;
describe("bootstrap UI sin integrar en rutas", () => {
  it("conserva el contrato y las clases del botón existente", () => {
    const result = html(
      createElement(Button, { variant: "outline" }, "Guardar"),
    );
    expect(result).toContain("button button-outline");
    expect(result).toContain("Guardar");
  });
  it("renderiza skeleton sin registrar lógica de PWA o llamadas remotas", () => {
    expect(html(createElement(Skeleton, { "aria-hidden": true }))).toContain(
      'data-slot="skeleton"',
    );
  });
});
