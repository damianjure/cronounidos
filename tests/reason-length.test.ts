import { expect, it } from "vitest";
import { reasonLengthOk } from "@/lib/reason-length";

it("COMP-13: un motivo vale entre 3 y 300 caracteres", () => {
  expect(reasonLengthOk("ab")).toBe(false);
  expect(reasonLengthOk("abc")).toBe(true);
  expect(reasonLengthOk("a".repeat(300))).toBe(true);
  expect(reasonLengthOk("a".repeat(301))).toBe(false);
});
