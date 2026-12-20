import { expect, it } from "vitest";
import { giveUpDetail } from "@/lib/give-up-detail";

const posts = [
  { key: "a", label: "Operador FOH · Sonido", status: "confirmed" as const },
  {
    key: "b",
    label: "Operador FOH · Sonido · Prueba de sonido",
    status: "confirmed" as const,
  },
  { key: "c", label: "Bienvenida", status: "pending" as const },
];

it("«Ya no puedo» says what it lets go and what stays confirmed", () => {
  expect(giveUpDetail(posts, ["a"])).toBe(
    "Dejás: Operador FOH · Sonido. Sigue confirmado: Operador FOH · Sonido · Prueba de sonido.",
  );
  expect(giveUpDetail(posts, ["a", "b"])).toBe(
    "Dejás: Operador FOH · Sonido y Operador FOH · Sonido · Prueba de sonido.",
  );
});

it("without names to show it says nothing", () => {
  expect(giveUpDetail([], ["a"])).toBeUndefined();
  expect(giveUpDetail(undefined, ["a"])).toBeUndefined();
});
