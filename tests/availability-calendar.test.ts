import { describe, expect, it } from "vitest";
import {
  markedDays,
  monthGrid,
  pickedDays,
  selectedLabel,
  shiftMonth,
} from "@/lib/availability/calendar";

describe("calendario de disponibilidad", () => {
  it("draws December 2026 from Monday, with the days of the neighbours", () => {
    const weeks = monthGrid(2026, 12);
    expect(weeks[0][0]).toEqual({ day: "2026-11-30", inMonth: false });
    expect(weeks[0][1]).toEqual({ day: "2026-12-01", inMonth: true });
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.at(-1)!.at(-1)!.day).toBe("2027-01-03");
    // Sundays are the last column: Dec 6 and 13.
    expect(weeks[0][6].day).toBe("2026-12-06");
    expect(weeks[1][6].day).toBe("2026-12-13");
  });
  it("marks every day of the saved ranges", () => {
    const set = markedDays([
      { starts_on: "2026-12-14", ends_on: "2026-12-16" },
      { starts_on: "2026-12-21", ends_on: "2026-12-21" },
    ]);
    expect([...set].sort()).toEqual([
      "2026-12-14",
      "2026-12-15",
      "2026-12-16",
      "2026-12-21",
    ]);
  });
  it("moves between months across the year", () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
  });
  it("names the picked days", () => {
    expect(selectedLabel([])).toBe("");
    expect(selectedLabel(["2026-12-14"])).toBe("14 dic");
    expect(selectedLabel(["2026-12-21", "2026-12-14"])).toBe("14 y 21 dic");
    expect(selectedLabel(["2026-12-07", "2026-12-14", "2026-12-21"])).toBe(
      "7, 14 y 21 dic",
    );
    expect(selectedLabel(["2026-11-29", "2026-12-06"])).toMatch(
      /^29 nov y 6 dic$/,
    );
  });
  it("accepts unique valid days and refuses anything else", () => {
    expect(
      pickedDays.parse(["2026-12-21", "2026-12-14", "2026-12-14"]),
    ).toEqual(["2026-12-14", "2026-12-21"]);
    expect(pickedDays.safeParse([]).success).toBe(false);
    expect(pickedDays.safeParse(["2026-02-30"]).success).toBe(false);
    expect(pickedDays.safeParse(["mañana"]).success).toBe(false);
    expect(
      pickedDays.safeParse(
        Array.from(
          { length: 61 },
          (_, i) => `2026-12-${String((i % 28) + 1).padStart(2, "0")}`,
        ),
      ).success,
    ).toBe(false);
  });
});
