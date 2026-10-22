import { it, expect } from "vitest";
import { dateLabel } from "@/lib/date-label";
it("renders canonical date locally without a timezone day shift", () => {
  expect(dateLabel("2026-10-21")).toBe("21 de octubre de 2026");
  expect(dateLabel("2026-03-08")).toBe("8 de marzo de 2026");
});
it("does not normalize invalid calendar input into a different day", () => {
  for (const value of ["", "invalid", "2026-02-31"])
    expect(dateLabel(value)).toBe(value);
});
