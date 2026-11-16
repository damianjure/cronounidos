import { expect, it } from "vitest";
import { reasonLengthOk } from "@/lib/reason-length";

it("COMP-13: un motivo vale entre 3 y 300 caracteres", () => {
  expect(reasonLengthOk("ab")).toBe(false);
  expect(reasonLengthOk("abc")).toBe(true);
  expect(reasonLengthOk("a".repeat(300))).toBe(true);
  expect(reasonLengthOk("a".repeat(301))).toBe(false);
});

import { argentinaDate } from "@/lib/schedule-list";
import { pastDueWarning } from "@/lib/area-prep";
it("CONF-12: «hoy» sale de argentinaDate también en pastDueWarning (medianoche de Buenos Aires)", () => {
  // 02:30Z del 10 = 23:30 del 9 en Buenos Aires.
  const now = new Date("2029-12-10T02:30:00Z");
  expect(argentinaDate(now)).toBe("2029-12-09");
  expect(pastDueWarning("2029-12-09", now)).toBeNull();
  expect(pastDueWarning("2029-12-08", now)).toMatch(/ya pasó/);
});
