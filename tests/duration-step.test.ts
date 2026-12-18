import { expect, it } from "vitest";
import { stepMinutes, MAX_MINUTES } from "@/lib/editor/duration-step";

const min = (m: number) => m * 60;

it("sumar y quitar van de a 5 minutos exactos", () => {
  expect(stepMinutes(min(25), 1)).toBe(min(30));
  expect(stepMinutes(min(25), -1)).toBe(min(20));
});

it("desde un valor que no es múltiplo de 5 llega al múltiplo más cercano en esa dirección", () => {
  expect(stepMinutes(min(27), 1)).toBe(min(30));
  expect(stepMinutes(min(27), -1)).toBe(min(25));
  expect(stepMinutes(min(2.5), 1)).toBe(min(5));
  expect(stepMinutes(min(2.5), -1)).toBe(0);
});

it("no baja de 0 ni pasa de 1440 minutos", () => {
  expect(stepMinutes(min(3), -1)).toBe(0);
  expect(stepMinutes(0, -1)).toBe(0);
  expect(stepMinutes(min(1438), 1)).toBe(min(MAX_MINUTES));
  expect(stepMinutes(min(MAX_MINUTES), 1)).toBe(min(MAX_MINUTES));
});

it("el resultado son segundos enteros", () => {
  expect(Number.isInteger(stepMinutes(min(12.5) + 1, 1))).toBe(true);
});
