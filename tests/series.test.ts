import { expect, it } from "vitest";
import { weeklyDates } from "@/lib/editor/series";
it("repeats every week up to the end date, inclusive", () => {
  expect(weeklyDates("2029-11-04", "2029-11-25")).toEqual([
    "2029-11-04",
    "2029-11-11",
    "2029-11-18",
    "2029-11-25",
  ]);
  expect(weeklyDates("2029-11-04", "2029-11-24")).toHaveLength(3);
});
it("crosses month and year boundaries without drifting by daylight saving", () => {
  expect(weeklyDates("2029-12-23", "2030-01-06")).toEqual([
    "2029-12-23",
    "2029-12-30",
    "2030-01-06",
  ]);
});
it("refuses empty, reversed or too long series", () => {
  expect(() => weeklyDates("2029-11-04", "2029-11-04")).toThrow(/al menos dos/);
  expect(() => weeklyDates("2029-11-04", "2029-10-01")).toThrow(/al menos dos/);
  expect(() => weeklyDates("2029-01-07", "2029-12-30")).toThrow(/12/);
  expect(() => weeklyDates("x", "2029-12-30")).toThrow();
});
