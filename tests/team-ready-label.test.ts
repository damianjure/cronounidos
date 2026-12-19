import { describe, expect, it } from "vitest";
import {
  readyLabel,
  teamReadyBoard,
  teamReadyMeetings,
} from "@/lib/team-ready";

// Plan 6.1: en Puestos cada equipo muestra «Listo», «Armando · n de m» o «Sin
// empezar». El texto sale de un solo lugar para que la pantalla del Responsable
// y la del Coordinador digan lo mismo.
describe("cómo se muestra el equipo listo", () => {
  it("dice «Listo» cuando el Responsable lo marcó y nadie se bajó", () => {
    expect(readyLabel({ state: "ready", confirmed: 2, required: 2 })).toBe(
      "Listo",
    );
  });

  it("dice «Armando · n de m» mientras se arma", () => {
    expect(readyLabel({ state: "building", confirmed: 1, required: 3 })).toBe(
      "Armando · 1 de 3",
    );
  });

  it("si ya confirmaron todos y falta la marca, no repite «Armando»", () => {
    expect(readyLabel({ state: "building", confirmed: 3, required: 3 })).toBe(
      "Falta el “Listo”",
    );
  });

  it("sin puestos requeridos no inventa un total", () => {
    expect(readyLabel({ state: "building", confirmed: 0, required: 0 })).toBe(
      "Armando",
    );
  });

  it("dice «Sin empezar» cuando no hay marca ni gente", () => {
    expect(readyLabel({ state: "none", confirmed: 0, required: 2 })).toBe(
      "Sin empezar",
    );
  });

  it("lee lo que devuelve la base y descarta renglones rotos", () => {
    expect(
      teamReadyBoard.parse([
        {
          teamId: "e2000000-0000-4000-8000-000000000200",
          name: "Sonido",
          state: "ready",
          confirmed: 2,
          required: 2,
        },
      ]),
    ).toHaveLength(1);
    expect(teamReadyBoard.safeParse([{ name: "Sonido" }]).success).toBe(false);
    expect(teamReadyMeetings.parse([])).toEqual([]);
  });
});
