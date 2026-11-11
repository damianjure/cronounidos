import { describe, expect, it } from "vitest";
import {
  candidatesFor,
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
      "Confirmó",
      "Asignado sin responder",
      "No disponible",
      "Libre",
      "No asignado",
    ]);
    const groups = groupByState(
      peopleMatrix.parse([person("Ana", "free"), person("Beto", "confirmed")]),
    );
    expect(groups.map((g) => g.state)).toEqual([
      "confirmed",
      "pending",
      "unavailable",
      "free",
      "unassigned",
    ]);
    expect(groups[0].people.map((p) => p.name)).toEqual(["Beto"]);
    expect(groups[3].people.map((p) => p.name)).toEqual(["Ana"]);
  });
  it("rejects an unknown state", () => {
    expect(peopleMatrix.safeParse([person("X", "maybe")]).success).toBe(false);
  });
  it("candidates for an empty position exclude No disponible and put busy people last", () => {
    const away = { personId: id(), name: "Ausente", busy: false };
    const list = [
      { personId: id(), name: "Zoe", busy: true },
      { personId: id(), name: "Ana", busy: false },
      away,
    ];
    const out = candidatesFor(list, new Set([away.personId]));
    expect(out.map((p) => p.name)).toEqual(["Ana", "Zoe"]);
    expect(out.find((p) => p.name === "Zoe")?.busy).toBe(true);
  });
  it("candidates who said «puedo» for the date come first, then the rest by name; busy still last", () => {
    const ana = { personId: id(), name: "Ana", busy: false };
    const beto = { personId: id(), name: "Beto", busy: false };
    const zoe = { personId: id(), name: "Zoe", busy: false };
    const busy = { personId: id(), name: "Abel", busy: true };
    const out = candidatesFor(
      [ana, beto, zoe, busy],
      new Set(),
      new Set([zoe.personId, busy.personId]),
    );
    expect(out.map((p) => p.name)).toEqual(["Zoe", "Ana", "Beto", "Abel"]);
  });
});
