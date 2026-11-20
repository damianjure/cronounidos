import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("@/app/auth/actions", () => ({
  authAction: vi.fn(),
  googleSignIn: vi.fn(),
}));
vi.mock("@/app/cambiar-clave/actions", () => ({ changePassword: vi.fn() }));
import { AuthForm } from "../src/components/auth-form";
import { ChangePasswordForm } from "../src/components/change-password-form";

// A native `action` makes React 19 reset the form when the action settles: the
// «Mostrar contraseña» box was unticked while the keys stayed visible (F1-05)
// and a wrong current password also emptied the new-password fields (F1-07).
// Forms submitted by hand (onSubmit) are never reset, so none may carry one.
const NATIVE_ACTION = "javascript:throw";

it("change-password form is not submitted through a native action", () => {
  for (const withPassword of [true, false]) {
    const html = renderToStaticMarkup(h(ChangePasswordForm, { withPassword }));
    expect(html).not.toContain(NATIVE_ACTION);
  }
});

it("the auth form is not submitted through a native action in any mode", () => {
  // Google stays off: its button form is a plain redirect with no fields.
  for (const mode of ["login", "signup", "recover", "update"] as const) {
    const html = renderToStaticMarkup(h(AuthForm, { mode }));
    expect(html).toContain("<form");
    expect(html).not.toContain(NATIVE_ACTION);
  }
});

// Before hydration a form without `action` submits natively: with the default
// GET the password would end up in the URL and the history.
it("password forms never submit through GET before hydration", () => {
  const htmls = [
    renderToStaticMarkup(h(ChangePasswordForm, { withPassword: true })),
    ...(["login", "signup", "recover", "update"] as const).map((mode) =>
      renderToStaticMarkup(h(AuthForm, { mode })),
    ),
  ];
  for (const html of htmls) expect(html).toMatch(/<form[^>]*method="post"/);
});
