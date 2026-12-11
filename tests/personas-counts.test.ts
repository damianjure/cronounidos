import { describe, expect, it } from "vitest";
import {
  countStatuses,
  countsState,
  participantCoverage,
} from "@/lib/program/participants";
import { summarize, type ConfirmationRow } from "@/lib/confirmations/model";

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
  it("gives the same numbers whatever screen asks", () => {
    const rows = statuses.map((status) => ({ status }));
    const a = participantCoverage(rows as never);
    const b = summarize(rows as unknown as ConfirmationRow[]);
    expect([a.total, a.confirmed, a.unavailable]).toEqual([
      b.total,
      b.confirmed,
      b.unavailable,
    ]);
    expect(b.pending).toBe(countStatuses([...statuses]).pending);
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
  it("counts an assigned responsible as a participant", () => {
    const participants = [] as { status: "pending" | "confirmed" }[];
    const responsibles = [{ status: "pending" as const }];
    const counts = countStatuses(
      [...participants, ...responsibles].map((r) => r.status),
    );
    expect(countsState(counts, "ninguno todavía")).toBe("1 pendiente");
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
  it("keeps summarize's previous output", () => {
    const row = (status: ConfirmationRow["status"]) =>
      ({ status }) as ConfirmationRow;
    expect(
      summarize([row("unsure"), row("pending"), row("confirmed")]),
    ).toEqual({
      total: 3,
      confirmed: 1,
      pending: 2,
      unsure: 1,
      unavailable: 0,
    });
  });
});
