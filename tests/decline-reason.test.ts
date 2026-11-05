import { expect, it } from "vitest";
import { declineReasonMessage } from "@/lib/confirmations/decline-reason";
it.each([
  ["", "Contanos por qué no podés (mínimo 3 caracteres)."],
  ["  ab ", "Contanos por qué no podés (mínimo 3 caracteres)."],
  ["  Viajo ", null],
])("validates the trimmed reason", (value, error) => {
  expect(declineReasonMessage(value)).toBe(error);
});
