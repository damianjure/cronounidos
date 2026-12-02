import { describe, expect, it } from "vitest";
import { ALL_PILLS_MAX, matchOptions } from "@/components/pick/pill-picker";

const people = [
  { id: "1", name: "Gabriela Pérez" },
  { id: "2", name: "Lucía Quiroga" },
  { id: "3", name: "Ángel Ríos" },
];

describe("selector de pills", () => {
  it("coincide por el inicio de cualquier palabra, sin tildes", () => {
    expect(matchOptions(people, "ga").map((p) => p.id)).toEqual(["1"]);
    expect(matchOptions(people, "angel").map((p) => p.id)).toEqual(["3"]);
    expect(matchOptions(people, "lucia q").map((p) => p.id)).toEqual(["2"]);
  });
  it("acota las sugerencias y no devuelve nada si nadie coincide", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({
      id: String(i),
      name: `Ana ${i}`,
    }));
    expect(matchOptions(many, "ana")).toHaveLength(6);
    expect(matchOptions(people, "zz")).toEqual([]);
  });
  it("muestra todas las opciones como pills solo si son pocas", () => {
    expect(ALL_PILLS_MAX).toBe(12);
  });
});
