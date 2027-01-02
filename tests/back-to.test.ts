import { expect, it } from "vitest";
import { backTo, originQuery } from "@/lib/back-to";

it("returns to the screen that opened it, from a closed list", () => {
  expect(backTo("inicio").href).toBe("/inicio");
  expect(backTo("calendario", "2027-03-10")).toEqual({
    href: "/calendario?month=2027-03",
    label: "Calendario",
  });
  // From a chosen day it goes back to that day.
  expect(backTo("calendario-dia", "2027-03-10")).toEqual({
    href: "/calendario?month=2027-03&dia=2027-03-10",
    label: "Calendario",
  });
  expect(backTo("calendario-dia").href).toBe("/calendario");
  expect(originQuery("calendario-dia")).toBe("?volver=calendario-dia");
  expect(backTo("https://example.com").href).toBe("/cronograma");
  expect(backTo(undefined).label).toBe("Reuniones");
});
