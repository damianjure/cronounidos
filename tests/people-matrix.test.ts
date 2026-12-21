import { describe, expect, it } from "vitest";
import {
  groupByState,
  peopleMatrix,
  STATE_LABEL,
} from "@/lib/staffing/people-matrix";

const id = () => crypto.randomUUID();
const person = (name: string, state: string) => ({
  personId: id(),
  name,
  teams: [],
  state,
});

describe("people matrix", () => {
  it("labels the five states in Spanish, in a fixed order", () => {
    expect(Object.values(STATE_LABEL)).toEqual([
      "Confirmado",
      "Pendiente",
      "No puede",
      "Libre",
      "Sin asignar",
    ]);
    const groups = groupByState(
      peopleMatrix.parse([person("Ana", "free"), person("Beto", "confirmed")]),
    );
    expect(groups.map((g) => g.state)).toEqual([
      "free",
      "pending",
      "unavailable",
      "confirmed",
      "unassigned",
    ]);
    expect(groups[0].people.map((p) => p.name)).toEqual(["Ana"]);
    expect(groups[3].people.map((p) => p.name)).toEqual(["Beto"]);
  });
  it("rejects an unknown state", () => {
    expect(peopleMatrix.safeParse([person("X", "maybe")]).success).toBe(false);
  });
});
