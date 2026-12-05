import { expect, it } from "vitest";
import { backTo } from "@/lib/back-to";

it("returns to the screen that opened it, from a closed list", () => {
  expect(backTo("inicio").href).toBe("/inicio");
  expect(backTo("calendario", "2027-03-10")).toEqual({
    href: "/calendario?month=2027-03",
    label: "Calendario",
  });
  expect(backTo("https://example.com").href).toBe("/cronograma");
  expect(backTo(undefined).label).toBe("Cronograma");
});
