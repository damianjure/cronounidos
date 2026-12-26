import { expect, it } from "vitest";
import { contentLabel } from "@/components/meeting/personas-summary";

// Opción C (30/11/2026): dos estados simples por equipo, sin conteos ni «falta».
it("cada equipo dice si tiene canciones y cómo está su material", () => {
  expect(contentLabel({ songs: 3, material: "prepared" })).toBe(
    "Con canciones · Material preparado",
  );
  expect(contentLabel({ songs: 0, material: "pending" })).toBe(
    "Sin canciones · Material pendiente",
  );
  expect(contentLabel({ songs: 0, material: "none" })).toBe(
    "Sin canciones · Sin material",
  );
});

it("sin permiso de contenido no dice nada", () => {
  expect(contentLabel(undefined)).toBeNull();
});
