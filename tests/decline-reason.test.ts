import { expect, it } from "vitest";
import { declineReasonMessage } from "@/lib/confirmations/decline-reason";
it.each([
  ["", null],
  ["   ", null],
  ["No", null],
  ["  Viajo ", null],
  ["x".repeat(300), null],
  ["x".repeat(301), "El motivo puede tener hasta 300 caracteres."],
])("the reason is optional and only has a maximum", (value, error) => {
  expect(declineReasonMessage(value)).toBe(error);
});
