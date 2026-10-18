import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Badge } from "../src/components/ui/badge";
import { Button } from "../src/components/ui/button";
import { Calendar } from "../src/components/ui/calendar";
import { Card, CardContent, CardTitle } from "../src/components/ui/card";
import { Input } from "../src/components/ui/input";
import { Label } from "../src/components/ui/label";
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
  it("renderiza las nuevas tarjetas y badges sin otro helper de clases", () => {
    const result = html(
      createElement(
        Card,
        null,
        createElement(CardTitle, null, "Reunión"),
        createElement(
          CardContent,
          null,
          createElement(Badge, null, "Borrador"),
        ),
      ),
    );
    expect(result).toContain('data-slot="card"');
    expect(result).toContain("Reunión");
    expect(result).toContain("Borrador");
  });
  it("propaga etiquetas, atributos nativos y estado deshabilitado", () => {
    const result = html(
      createElement(
        "form",
        null,
        createElement(Label, { htmlFor: "nombre" }, "Nombre"),
        createElement(Input, {
          id: "nombre",
          name: "nombre",
          required: true,
          disabled: true,
        }),
      ),
    );
    expect(result).toContain('for="nombre"');
    expect(result).toContain('id="nombre"');
    expect(result).toContain('required=""');
    expect(result).toContain('disabled=""');
  });
  it("renderiza skeleton sin registrar lógica de PWA o llamadas remotas", () => {
    expect(html(createElement(Skeleton, { "aria-hidden": true }))).toContain(
      'data-slot="skeleton"',
    );
  });
  it("renderiza el date picker en español usando el botón original", () => {
    const result = html(
      createElement(Calendar, {
        defaultMonth: new Date(2026, 9, 1),
        mode: "single",
        selected: new Date(2026, 9, 18),
      }),
    );
    expect(result).toContain("octubre");
    expect(result).toContain("button-ghost");
    expect(result).toContain("--spacing(11)");
    expect(result).not.toContain('size="icon"');
  });
});
