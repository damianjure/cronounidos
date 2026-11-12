import { expect, it } from "vitest";
import { nameCollisions } from "@/lib/account-labels";

// Acta L2305: two accounts with the same visible name looked identical.
it("flags only the names that more than one account shares", () => {
  const shared = nameCollisions([
    { name: "Ana" },
    { name: "Ana" },
    { name: "Beto" },
  ]);
  expect(shared("Ana")).toBe(true);
  expect(shared("Beto")).toBe(false);
});

it("compares names ignoring case, accents and extra spaces", () => {
  const shared = nameCollisions([
    { name: "Ana " },
    { name: "ANA" },
    { name: "Aná" },
  ]);
  expect(shared("ana")).toBe(true);
});

it("never flags an empty or missing name", () => {
  const shared = nameCollisions([
    { name: "" },
    { name: null },
    { name: undefined },
  ]);
  expect(shared("")).toBe(false);
  expect(shared(null)).toBe(false);
});
