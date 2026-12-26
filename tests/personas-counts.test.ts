import { describe, expect, it } from "vitest";
import {
  countStatuses,
  countsState,
  participantCoverage,
} from "@/lib/program/participants";

const statuses = [
  "confirmed",
  "pending",
  "unsure",
  "unavailable",
  "pending",
] as const;

describe("one count for «Personas»", () => {
  it("counts confirmados, pendientes (aún no sé incluido) and no pueden", () => {
    expect(countStatuses([...statuses])).toEqual({
      total: 5,
      confirmed: 1,
      pending: 3,
      unavailable: 1,
    });
  });
  it("never says «sin confirmar» next to a different pending number", () => {
    const counts = countStatuses([...statuses]);
    expect(countsState(counts, "ninguno todavía")).toBe(
      "3 pendientes · 1 no puede",
    );
    expect(countsState(countStatuses(["confirmed"]), "x")).toBe(
      "todos confirmados",
    );
    expect(countsState(countStatuses([]), "ninguno todavía")).toBe(
      "ninguno todavía",
    );
    expect(
      countsState(countStatuses(["unavailable", "unavailable"]), "x"),
    ).toBe("2 no pueden");
  });
  it("keeps participantCoverage's previous output", () => {
    expect(
      participantCoverage([
        { status: "confirmed" },
        { status: "pending" },
        { status: "unavailable" },
      ]),
    ).toEqual({ total: 3, confirmed: 1, pending: 1, unavailable: 1 });
  });
});
