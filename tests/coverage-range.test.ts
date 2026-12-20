import { expect, it } from "vitest";
import { coverageRange } from "@/lib/staffing/coverage";

// The database: p_to is exclusive; it refuses p_to <= p_from and more than 42 days.
const days = (r: { p_from: string; p_to: string }) =>
  (Date.parse(r.p_to) - Date.parse(r.p_from)) / 86_400_000;

it("asks for 42 days from the first meeting, never an empty range", () => {
  const range = coverageRange("2099-03-03");
  expect(range).toEqual({ p_from: "2099-03-03", p_to: "2099-04-14" });
  expect(days(range)).toBe(42);
});
it("the last of four meetings on the first day or within the window is inside it", () => {
  const range = coverageRange("2099-03-03");
  for (const last of ["2099-03-03", "2099-04-13"])
    expect(last < range.p_to && last >= range.p_from).toBe(true);
});
