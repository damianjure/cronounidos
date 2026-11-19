import type { FormResult } from "@/lib/ux-forms";

export type AuthValues = {
  email: string;
  password: string;
  passwordConfirm: string;
};

// What the auth form keeps typed once the action answers. A success (sign-up
// sent, link sent) never leaves a password on screen (F1-06); a mistake keeps
// everything so the person corrects it without retyping (F1-07).
export function valuesAfterAnswer(
  values: AuthValues,
  answer: FormResult,
): AuthValues {
  return answer.ok ? { ...values, password: "", passwordConfirm: "" } : values;
}
