import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  passwordVisibility,
  type PasswordVisibility,
} from "../src/lib/password-visibility";

const src = (file: string) => readFileSync(file, "utf8");

// F1-05: «Mostrar contraseña» stayed visually ticked or unticked out of step
// with the fields after an error. The box is pure view state: only the person
// toggles it; an action answer (ok or error) never moves it.
it("the show-password box only changes when the person toggles it", () => {
  let state: PasswordVisibility = false;
  state = passwordVisibility(state, { type: "toggle", checked: true });
  expect(state).toBe(true);
  state = passwordVisibility(state, { type: "answer", ok: false });
  expect(state).toBe(true);
  state = passwordVisibility(state, { type: "answer", ok: true });
  expect(state).toBe(true);
  state = passwordVisibility(state, { type: "toggle", checked: false });
  expect(state).toBe(false);
  state = passwordVisibility(state, { type: "answer", ok: false });
  expect(state).toBe(false);
});

it("both password forms drive the box with the reducer", () => {
  for (const file of [
    "src/components/auth-form.tsx",
    "src/components/change-password-form.tsx",
  ]) {
    const code = src(file);
    expect(code).toMatch(/passwordVisibility/);
    expect(code).toMatch(/useReducer\(\s*passwordVisibility/);
  }
});

// Passwords never travel back through the action state (it reaches the client
// and stays in memory): the result type has no value-carrying key and the
// password actions never put a typed secret in what they return.
it("FormResult carries no password or typed values", () => {
  const type = src("src/lib/ux-forms.ts").match(
    /export type FormResult = \{[\s\S]*?\n\};/,
  )?.[0];
  expect(type).toBeDefined();
  const keys = [...type!.matchAll(/^\s{2}(\w+)\??:/gm)].map((m) => m[1]);
  expect(keys.sort()).toEqual(["fieldErrors", "message", "ok", "savedId"]);
});

it("password actions never return what was typed", () => {
  for (const file of [
    "src/app/auth/actions.ts",
    "src/app/cambiar-clave/actions.ts",
  ]) {
    const returns = [...src(file).matchAll(/return\s*\{[^;]*?\};/g)].map(
      (m) => m[0],
    );
    expect(returns.length).toBeGreaterThan(0);
    for (const r of returns) {
      // Shorthand or explicit use of the secrets as a returned value.
      expect(r).not.toMatch(/[{,]\s*(password|current|confirm)\s*[,}]/);
      expect(r).not.toMatch(/\bform\.get\(/);
    }
  }
});
