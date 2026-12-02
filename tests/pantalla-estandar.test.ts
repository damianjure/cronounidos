import { describe, expect, it } from "vitest";
import { usesPageStandard } from "@/lib/pantalla-estandar";

describe("usesPageStandard", () => {
  it("is on for migrated routes, with or without a trailing slash", () => {
    expect(usesPageStandard("/respuestas")).toBe(true);
    expect(usesPageStandard("/cronograma/")).toBe(true);
    expect(usesPageStandard("/cronograma/nueva")).toBe(true);
  });

  it("is off for routes not migrated yet and for nested pages", () => {
    expect(usesPageStandard("/calendario")).toBe(false);
    expect(usesPageStandard("/cronograma/abc/editar")).toBe(false);
    expect(usesPageStandard("/inicio")).toBe(false);
  });
});
