import { expect, it } from "vitest";
import { nextLoadDate } from "../scripts/load/lib.mjs";

// Old issue 10 (08/12/2026): load meetings no longer all fall on
// «Domingo 10 de marzo»; each one takes the next Sunday.
it("gives each load meeting its own Sunday", () => {
  const dates = [nextLoadDate(), nextLoadDate(), nextLoadDate()];
  expect(new Set(dates).size).toBe(3);
  for (const date of dates)
    expect(new Date(`${date}T12:00:00Z`).getUTCDay()).toBe(0);
});
