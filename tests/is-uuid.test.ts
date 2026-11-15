import { expect, it } from "vitest";
import { isUuid } from "../src/lib/is-uuid";

it("acepta ids con la forma 8-4-4-4-12, sea cual sea la versión", () => {
  expect(isUuid("00000000-0000-4000-8000-000000000001")).toBe(true);
  expect(isUuid("11111111-1111-1111-1111-111111111111")).toBe(true);
  expect(isUuid("ABCDEF01-2345-6789-ABCD-EF0123456789")).toBe(true);
});
it("rechaza lo que solo parecía uuid por su largo (CRONO-14)", () => {
  expect(isUuid("-".repeat(36))).toBe(false);
  expect(isUuid("0".repeat(36))).toBe(false);
  expect(isUuid("00000000-0000-4000-8000-00000000000g")).toBe(false);
  expect(isUuid("")).toBe(false);
});
