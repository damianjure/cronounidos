import { expect, it } from "vitest";
import { shortDayLabelYear } from "../src/lib/home-emphasis";

it("shows the short day and the year only when it is not the current one", () => {
  expect(shortDayLabelYear("2026-12-14", "2026")).toBe("Lun 14/12");
  expect(shortDayLabelYear("2027-01-03", "2026")).toBe("Dom 03/01/2027");
});
