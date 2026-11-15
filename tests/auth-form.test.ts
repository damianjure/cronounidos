import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/auth/actions", () => ({
  authAction: vi.fn(),
  googleSignIn: vi.fn(),
}));
import { AuthForm } from "../src/components/auth-form";

const text = (html: string) => html.replace(/<[^>]+>/g, "");
const login = (googleEnabled = true) =>
  renderToStaticMarkup(
    createElement(AuthForm, { mode: "login", googleEnabled }),
  );

it("login greets the team and keeps «Ingresar» as the button", () => {
  const html = login();
  expect(html).toMatch(/<h1[^>]*>Entrá a tu equipo<\/h1>/);
  expect(html).toMatch(/<button[^>]*>Ingresar<\/button>/);
});

it("login puts Google first, then the divider, then the email form", () => {
  const html = login();
  const google = html.indexOf("Continuar con Google");
  const divider = html.indexOf("o con tu correo");
  const email = html.indexOf('name="email"');
  expect(google).toBeGreaterThan(-1);
  expect(divider).toBeGreaterThan(google);
  expect(email).toBeGreaterThan(divider);
});

it("login without Google shows no divider", () => {
  const html = login(false);
  expect(html).not.toContain("Continuar con Google");
  expect(html).not.toContain("o con tu correo");
});

it("login has no asterisks or required legend, but the fields stay required", () => {
  const html = login();
  expect(html).not.toContain("required-mark");
  expect(html).not.toContain("required-legend");
  const inputs = (html.match(/<input[^>]*>/g) ?? []).filter(
    (i) => !i.includes('type="checkbox"'),
  );
  expect(inputs).toHaveLength(2);
  for (const input of inputs) expect(input).toContain("required");
});

it("login labels the fields «Correo» and «Contraseña»", () => {
  const html = login();
  expect(html).toContain('<span class="field-label">Correo</span>');
  expect(html).toContain('<span class="field-label">Contraseña</span>');
  // The accessible name stays the longer one: it contains the visible text.
  expect(html).toContain('aria-label="Correo electrónico"');
});

it("login lists the recovery and sign-up links and the first-time note", () => {
  const html = login();
  const plain = text(html);
  expect(plain).toContain(
    "¿Primera vez? Si te invitaron, entrás directo. Si no, Administración revisa tu cuenta.",
  );
  expect(html).toContain('href="/recuperar">Olvidé mi contraseña</a>');
  expect(html).toContain('href="/registro">Crear cuenta</a>');
  expect(html).toContain('href="/">Ver agenda pública</a>');
  expect(html.indexOf("Olvidé mi contraseña")).toBeLessThan(
    html.indexOf("Crear cuenta"),
  );
});

it.each(["signup", "recover"] as const)(
  "%s keeps asterisks and its own title",
  (mode) => {
    const html = renderToStaticMarkup(createElement(AuthForm, { mode }));
    expect(html).toContain("required-mark");
    expect(html).not.toContain("Entrá a tu equipo");
  },
);

it("signup keeps Google after the form", () => {
  const html = renderToStaticMarkup(
    createElement(AuthForm, { mode: "signup", googleEnabled: true }),
  );
  expect(html.indexOf("Continuar con Google")).toBeGreaterThan(
    html.indexOf('name="email"'),
  );
  expect(html).toContain("o con Google");
});

it("says what Google shares, right under its button", () => {
  const html = login();
  expect(html).toContain(
    "Google comparte tu nombre, correo y foto. No pedimos nada más.",
  );
  expect(html.indexOf("Continuar con Google")).toBeLessThan(
    html.indexOf("Google comparte tu nombre"),
  );
  expect(login(false)).not.toContain("Google comparte");
});

const render = (mode: "update" | "signup" | "recover" | "login") =>
  renderToStaticMarkup(createElement(AuthForm, { mode }));
const names = (html: string) =>
  [...html.matchAll(/<input[^>]*name="([^"]+)"/g)].map((m) => m[1]);

it("choosing a new password from the email link does not ask for the email again", () => {
  const html = render("update");
  expect(names(html)).toEqual(["password", "passwordConfirm"]);
  expect(html).not.toContain("Correo electrónico");
  expect(html).toContain("Pedí uno nuevo");
});
it("sign-up asks to repeat the password and says what is rejected", () => {
  const html = render("signup");
  expect(names(html)).toEqual(["email", "password", "passwordConfirm"]);
  expect(html).not.toContain("Nombre visible");
  expect(html).toContain("Repetí la contraseña");
  expect(html).toContain("Evitá tu nombre, tu correo y las claves comunes");
});
it("password fields can be shown, and the new-password ones are marked for password managers", () => {
  const html = render("signup");
  expect(html).toContain("Mostrar contraseña");
  const fields = [
    ...html.matchAll(/<input[^>]*name="password(?:Confirm)?"[^>]*>/g),
  ].map((m) => m[0]);
  expect(fields).toHaveLength(2);
  for (const f of fields) expect(f).toContain('autoComplete="new-password"');
});
it("login and recovery keep their fields; recovery has no password to show", () => {
  expect(names(render("login"))).toEqual(["email", "password"]);
  expect(names(render("recover"))).toEqual(["email"]);
  expect(render("recover")).not.toContain("Mostrar contraseña");
});

it("the repeat field has no native length rule, so the browser does not show its own message", () => {
  const html = renderToStaticMarkup(
    createElement(AuthForm, { mode: "update" }),
  );
  const repeat =
    html.match(/<input[^>]*name="passwordConfirm"[^>]*>/)?.[0] ?? "";
  expect(repeat).toContain("required");
  expect(repeat).not.toContain("minLength");
});

const NOTE =
  "Si te invitaron, entrás directo. Si no, Administración revisa tu cuenta.";
it("the approval text no longer says «un líder aprueba» on any auth screen", () => {
  for (const mode of ["login", "signup"] as const)
    for (const googleEnabled of [true, false])
      expect(
        text(
          renderToStaticMarkup(
            createElement(AuthForm, { mode, googleEnabled }),
          ),
        ),
      ).not.toContain("líder");
});
it("sign-up says it once, with or without Google", () => {
  for (const googleEnabled of [true, false]) {
    const plain = text(
      renderToStaticMarkup(
        createElement(AuthForm, { mode: "signup", googleEnabled }),
      ),
    );
    expect(plain.split(NOTE)).toHaveLength(2);
  }
});

// AUTH-1: older accounts may have a shorter password; the browser must not
// block the login submit for it. The 10-character rule is for choosing one.
it("login does not enforce a minimum length, but sign-up and update do", () => {
  const field = (mode: "login" | "signup" | "update") =>
    renderToStaticMarkup(
      createElement(AuthForm, { mode, googleEnabled: false }),
    ).match(/<input[^>]*name="password"[^>]*>/)?.[0] ?? "";
  expect(field("login")).not.toContain("minLength");
  expect(field("login")).not.toContain("minlength");
  expect(field("signup")).toMatch(/minlength="10"/i);
  expect(field("update")).toMatch(/minlength="10"/i);
});
