import { expect, it } from "vitest";
import { baseDates } from "@/lib/availability/dates";

it("lists the next occurrences of a base, today included, in order", () => {
  // 2029-03-04 is a Sunday.
  expect(baseDates([0], "2029-03-04", 3)).toEqual([
    "2029-03-04",
    "2029-03-11",
    "2029-03-18",
  ]);
});
it("handles several weekdays and starts from a non matching day", () => {
  // Wednesday 2029-03-07: next Thursday(4) and Saturday(6), then the following week.
  expect(baseDates([4, 6], "2029-03-07", 4)).toEqual([
    "2029-03-08",
    "2029-03-10",
    "2029-03-15",
    "2029-03-17",
  ]);
});
it("returns nothing without weekdays", () => {
  expect(baseDates([], "2029-03-04", 3)).toEqual([]);
});
