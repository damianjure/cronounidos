import { expect, it } from "vitest";
import {
  availabilityRequest,
  rangeLabel,
  unavailableOn,
} from "@/lib/availability/model";
const person = "00000000-0000-4000-8000-000000000001";
it("accepts a range of days with an optional short note", () => {
  expect(
    availabilityRequest.parse({
      personId: person,
      startsOn: "2029-12-09",
      endsOn: "2029-12-11",
      note: "  Viaje  ",
    }),
  ).toEqual({
    personId: person,
    startsOn: "2029-12-09",
    endsOn: "2029-12-11",
    note: "Viaje",
  });
  expect(
    availabilityRequest.parse({
      personId: person,
      startsOn: "2029-12-09",
      endsOn: "",
      note: "",
    }),
  ).toMatchObject({ endsOn: "2029-12-09", note: null });
});
it("rejects an end before the start, ranges over 180 days and long notes", () => {
  const issues = (value: Record<string, string>) =>
    availabilityRequest.safeParse({ personId: person, note: "", ...value });
  expect(issues({ startsOn: "2029-12-09", endsOn: "2029-12-08" }).success).toBe(
    false,
  );
  expect(issues({ startsOn: "2029-01-01", endsOn: "2029-07-01" }).success).toBe(
    false,
  );
  expect(
    issues({
      startsOn: "2029-12-09",
      endsOn: "2029-12-09",
      note: "x".repeat(301),
    }).success,
  ).toBe(false);
  expect(issues({ startsOn: "09/12/2029", endsOn: "2029-12-09" }).success).toBe(
    false,
  );
});
it("labels single days and ranges in Spanish", () => {
  expect(rangeLabel("2029-12-09", "2029-12-09")).toBe("9 de diciembre de 2029");
  expect(rangeLabel("2029-12-09", "2029-12-11")).toBe(
    "del 9 de diciembre de 2029 al 11 de diciembre de 2029",
  );
});
it("finds who is unavailable on a given day, inclusive of both ends", () => {
  const rows = [
    { person_id: "a", starts_on: "2029-12-09", ends_on: "2029-12-11" },
    { person_id: "b", starts_on: "2029-12-12", ends_on: "2029-12-12" },
  ];
  expect([...unavailableOn(rows, "2029-12-11")]).toEqual(["a"]);
  expect([...unavailableOn(rows, "2029-12-12")]).toEqual(["b"]);
  expect([...unavailableOn(rows, "2029-12-13")]).toEqual([]);
});
