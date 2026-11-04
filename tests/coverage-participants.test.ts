import { describe, expect, it } from "vitest";
import {
  matrixSummary,
  participantMatrixRows,
  participantCoverageFailed,
  withParticipants,
  type MatrixRow,
} from "@/lib/staffing/coverage";
import type { CalendarMeeting } from "@/lib/calendar/model";

const position = (
  status: MatrixRow["status"],
  priority: MatrixRow["priority"] = "required",
): MatrixRow => ({
  meetingId: "m1",
  teamId: "t1",
  teamName: "Música",
  roleId: crypto.randomUUID(),
  roleName: "Guitarra",
  priority,
  status,
});
const part = (
  status: "pending" | "confirmed" | "unavailable",
  label = "Oración",
) => ({
  meetingId: "m1",
  participantId: crypto.randomUUID(),
  label,
  status,
});

describe("coverage with participants and groups", () => {
  it("counts each participant as one required row, never critical", () => {
    const rows = participantMatrixRows([
      part("confirmed"),
      part("pending", "Coro"),
    ]);
    expect(rows).toHaveLength(2);
    expect(
      rows.every(
        (r) => r.priority === "required" && r.teamName === "Participantes",
      ),
    ).toBe(true);
    expect(rows.map((r) => r.status)).toEqual(["confirmed", "pending"]);
  });
  it("a group is one position however many people it has", () => {
    // five singers, one group: a single row, not five.
    const rows = participantMatrixRows([part("confirmed", "Coro")]);
    expect(rows).toHaveLength(1);
  });
  it("does not duplicate positions: the same participant twice counts once", () => {
    const p = part("confirmed");
    expect(participantMatrixRows([p, p])).toHaveLength(1);
  });
  it("lowers coverage when the participant has not answered", () => {
    const base = [position("confirmed"), position("confirmed")];
    expect(matrixSummary(base).color).toBe("green");
    const merged = [...base, ...participantMatrixRows([part("pending")])];
    expect(matrixSummary(merged)).toMatchObject({
      label: "2/3 confirmados",
      color: "yellow",
    });
    expect(
      matrixSummary(participantMatrixRows([part("unavailable")])),
    ).toMatchObject({ color: "red" });
  });
  it("keeps the critical rule: green still needs every critical confirmed", () => {
    const rows = [
      position("pending", "critical"),
      ...Array.from({ length: 9 }, () => position("confirmed")),
      ...participantMatrixRows([part("confirmed")]),
    ];
    expect(matrixSummary(rows).color).toBe("yellow");
  });
  it("stays gray without positions or participants", () => {
    expect(matrixSummary([...participantMatrixRows([])]).color).toBe("gray");
  });
  it("adds participants to the calendar counts of their meeting only", () => {
    const meeting = (id: string): CalendarMeeting => ({
      id,
      title: "T",
      date: "2029-10-01",
      draft: false,
      hasDraftChanges: false,
      typeName: null,
      typeColor: "#aabbcc",
      total: 2,
      confirmed: 1,
      pending: 1,
      unavailable: 0,
      vacant: 0,
      criticalMissing: false,
    });
    const out = withParticipants(
      [meeting("m1"), meeting("m2")],
      [part("confirmed"), part("unavailable", "Coro")],
    );
    expect(out[0]).toMatchObject({
      total: 4,
      confirmed: 2,
      pending: 1,
      unavailable: 1,
    });
    expect(out[1]).toMatchObject({ total: 2, confirmed: 1 });
  });
});

describe("participant coverage failures", () => {
  it("Forbidden is expected; any other failure or malformed data is flagged", () => {
    expect(participantCoverageFailed({ code: "42501" }, false)).toBe(false);
    expect(participantCoverageFailed({ code: "XX000" }, false)).toBe(true);
    expect(participantCoverageFailed({}, false)).toBe(true);
    expect(participantCoverageFailed(null, false)).toBe(true);
    expect(participantCoverageFailed(null, true)).toBe(false);
  });
});
