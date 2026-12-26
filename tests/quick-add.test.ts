import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { QUICK_CHIPS, quickAddMatches } from "@/lib/editor/quick-add";

const types = [
  { id: "1", name: "Alabanza" },
  { id: "2", name: "Mensaje" },
  { id: "3", name: "Bienvenida" },
  { id: "4", name: "Anuncios" },
  { id: "5", name: "Oración" },
];

describe("quickAddMatches", () => {
  it("offers the first types when nothing is typed, and no exact match", () => {
    const { chips, exact } = quickAddMatches(types, "");
    expect(chips.map((t) => t.name)).toEqual([
      "Alabanza",
      "Mensaje",
      "Bienvenida",
      "Anuncios",
    ]);
    expect(chips).toHaveLength(QUICK_CHIPS);
    expect(exact).toBeNull();
  });

  it("filters by what is typed, ignoring case and accents", () => {
    expect(quickAddMatches(types, "ORACION").chips.map((t) => t.id)).toEqual([
      "5",
    ]);
    expect(quickAddMatches(types, "anu").chips.map((t) => t.name)).toEqual([
      "Anuncios",
    ]);
    expect(quickAddMatches(types, "an").chips.map((t) => t.name)).toEqual([
      "Alabanza",
      "Anuncios",
    ]);
  });

  it("takes the type when the name is exactly a type, not when it is part of one", () => {
    expect(quickAddMatches(types, "  mensaje ").exact?.id).toBe("2");
    expect(quickAddMatches(types, "Mensaj").exact).toBeNull();
  });

  it("a name that matches nothing is a custom activity: no chips, no type", () => {
    const { chips, exact } = quickAddMatches(types, "Prueba de cámaras");
    expect(chips).toEqual([]);
    expect(exact).toBeNull();
  });
});

// Pasada en el celular (25/12/2026): un campo deshabilitado pierde el foco y el
// teclado se cerraba después de cada actividad.
it("the field is never disabled while the previous activity is saved", () => {
  const source = readFileSync("src/components/editor/quick-add.tsx", "utf8");
  const field = source.slice(source.indexOf("<input"), source.indexOf("/>"));
  expect(field).toContain("ref={input}");
  expect(field).not.toContain("disabled");
});

// Mismo recorrido, en el Samsung: con el teclado abierto, el campo quedaba
// detrás de la barra inferior. El margen va en lo que se lleva a la vista.
it("the field scrolls into view above the navigation bar", () => {
  const css = readFileSync(
    "src/app/styles/16-live-editor-and-new-meeting.css",
    "utf8",
  );
  const rule = css.slice(css.indexOf(".quick-add-field input {"));
  expect(rule.slice(0, rule.indexOf("}"))).toMatch(
    /scroll-margin-bottom: calc\(var\(--bottom-nav-h\)/,
  );
});
