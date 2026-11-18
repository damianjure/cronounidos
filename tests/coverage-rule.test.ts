import { describe, expect, it } from "vitest";
import {
  coverageColor,
  coveragePercent,
  criticalChip,
  coverageProgress,
  matrixSummary,
  type MatrixRow,
} from "../src/lib/staffing/coverage";
import { summary, type CalendarMeeting } from "../src/lib/calendar/model";

// CONF-13: one rule for the calendar, the matrix and the positions bar.
it("floors the percentage with exact integer math", () => {
  expect(coveragePercent(29, 100)).toBe(29); // 29/100*100 is 28.999… in floats
  expect(coveragePercent(179, 200)).toBe(89); // 89.5% never reads 90%
  expect(coveragePercent(0, 0)).toBeNull();
});
it("a number below 90 is never painted green", () => {
  expect(coverageColor(179, 200, false)).toBe("yellow");
  expect(coverageColor(9, 10, false)).toBe("green");
  expect(coverageColor(9, 10, true)).toBe("yellow");
  expect(coverageColor(3, 5, false)).toBe("yellow"); // exactly 60%
  expect(coverageColor(59, 100, false)).toBe("red");
  expect(coverageColor(0, 0, false)).toBe("gray");
});
const id = "11111111-1111-4111-8111-111111111111";
function rows(confirmed: number, total: number): MatrixRow[] {
  return Array.from({ length: total }, (_, i) => ({
    meetingId: id,
    teamId: id,
    teamName: "Música",
    roleId: id,
    roleName: "Rol",
    priority: "required" as const,
    status: i < confirmed ? ("confirmed" as const) : ("pending" as const),
  }));
}
it("calendar, matrix and positions bar agree on the same counts", () => {
  for (const [confirmed, total] of [
    [179, 200],
    [29, 100],
    [9, 10],
    [3, 5],
    [0, 4],
  ]) {
    const calendar = summary({
      total,
      confirmed,
      criticalMissing: false,
    } as CalendarMeeting);
    const matrix = matrixSummary(rows(confirmed, total));
    const bar = coverageProgress(rows(confirmed, total));
    expect(calendar.color).toBe(matrix.color);
    expect(calendar.color).toBe(bar.color);
    expect(calendar.percentage).toBe(bar.percent);
  }
});

// Recorrido 18/11/2026: la etiqueta del resumen del mes habla solo de los
// puestos críticos, así que su color los sigue a ellos: rojo = falta alguno.
describe("criticalChip", () => {
  it("rojo y «Falta…» si falta algún crítico, verde y «Críticos confirmados» si no", () => {
    expect(criticalChip(0)).toEqual({
      text: "Críticos confirmados",
      color: "green",
    });
    expect(criticalChip(1)).toEqual({ text: "Falta 1 crítico", color: "red" });
    expect(criticalChip(3)).toEqual({
      text: "Faltan 3 críticos",
      color: "red",
    });
  });
});
