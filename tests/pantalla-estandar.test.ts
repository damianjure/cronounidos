import { describe, expect, it } from "vitest";
import { usesPageStandard } from "@/lib/pantalla-estandar";

describe("usesPageStandard", () => {
  it("is on for migrated routes, with or without a trailing slash", () => {
    expect(usesPageStandard("/respuestas")).toBe(true);
    expect(usesPageStandard("/cronograma/")).toBe(true);
    expect(usesPageStandard("/cronograma/nueva")).toBe(true);
  });

  it("covers the second batch (Administración, Cobertura, Recursos…)", () => {
    for (const path of [
      "/administracion/reportes",
      "/feedback/admin",
      "/cronograma/catalogos",
      "/mi-area/equipo",
      "/cobertura",
      "/calendario",
      "/recursos",
      "/canciones",
      "/mas",
      "/personas/10000000-0000-4000-8000-000000000101",
    ])
      expect(usesPageStandard(path)).toBe(true);
  });

  it("covers Observación, Nota, Material and Resumen (10/12/2026)", () => {
    for (const path of [
      "/cronograma/abc/observacion",
      "/cronograma/abc/resumen",
      "/notas/abc",
      "/material/abc",
    ])
      expect(usesPageStandard(path)).toBe(true);
    expect(usesPageStandard("/notas/abc/otra")).toBe(false);
  });

  it("is off for routes not migrated yet and for nested pages", () => {
    expect(usesPageStandard("/en-vivo/abc")).toBe(false);
    expect(usesPageStandard("/personas/abc/editar")).toBe(false);
    expect(usesPageStandard("/cronograma/abc")).toBe(false);
    expect(usesPageStandard("/cronograma/abc/editar")).toBe(false);
    expect(usesPageStandard("/inicio")).toBe(false);
  });
});
