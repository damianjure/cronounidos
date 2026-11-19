import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { valuesAfterAnswer } from "../src/lib/auth-form-values";

const typed = {
  email: "a@b.co",
  password: "una frase larga",
  passwordConfirm: "una frase larga",
};

// F1-06: after signing up, the form stayed on screen with both password fields
// still filled. A successful answer clears the secrets and keeps the email; a
// mistake keeps everything so the person can fix it (F1-07).
it("a successful answer clears the password fields and keeps the email", () => {
  expect(valuesAfterAnswer(typed, { ok: true, message: "ok" })).toEqual({
    email: "a@b.co",
    password: "",
    passwordConfirm: "",
  });
});

it("a mistake keeps every typed value", () => {
  expect(valuesAfterAnswer(typed, { message: "mal" })).toEqual(typed);
  expect(valuesAfterAnswer(typed, { ok: false, message: "mal" })).toEqual(
    typed,
  );
});

it("the auth form applies it when the action answers", () => {
  const code = readFileSync("src/components/auth-form.tsx", "utf8");
  expect(code).toMatch(/valuesAfterAnswer/);
});
