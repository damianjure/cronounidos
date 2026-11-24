import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/auth/actions", () => ({
  authAction: vi.fn(),
  googleSignIn: vi.fn(),
}));
import { AuthForm } from "../src/components/auth-form";

const text = (html: string) => html.replace(/<[^>]+>/g, "");
const names = (html: string) =>
  [...html.matchAll(/<input[^>]*name="([^"]+)"/g)].map((m) => m[1]);
const login = (googleEnabled = true, initialStep?: "email" | "password") =>
  renderToStaticMarkup(
    createElement(AuthForm, { mode: "login", googleEnabled, initialStep }),
  );

it("login greets the team; the email step continues, the password step enters", () => {
  const html = login();
  expect(html).toMatch(/<h1[^>]*>Entrá a tu equipo<\/h1>/);
  expect(html).toMatch(/<button[^>]*>Continuar con mi correo<\/button>/);
  expect(login(true, "password")).toMatch(/<button[^>]*>Ingresar<\/button>/);
});

it("login asks for the email first: the password field only opens in the second step", () => {
  expect(names(login(false))).toEqual(["email"]);
  const second = login(false, "password");
  expect(names(second)).toEqual(["email", "password"]);
  // The email stays in the form, locked, so the one submit carries both.
  expect(second.match(/<input[^>]*name="email"[^>]*>/)?.[0]).toContain(
    "readOnly",
  );
  expect(second).toContain("Cambiar correo");
  expect(second.indexOf('name="email"')).toBeLessThan(
    second.indexOf('name="password"'),
  );
});

it("Google is the main (primary) button on the login and an outline one on sign-up", () => {
  expect(login()).toMatch(
    /<button[^>]*class="button button-primary"[^>]*><svg[^>]*google-mark/,
  );
  const signup = renderToStaticMarkup(
    createElement(AuthForm, { mode: "signup", googleEnabled: true }),
  );
  expect(signup).toMatch(/button-outline[^>]*><svg[^>]*google-mark/);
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
  const html = login(true, "password");
  expect(html).not.toContain("required-mark");
  expect(html).not.toContain("required-legend");
  const inputs = (html.match(/<input[^>]*>/g) ?? []).filter(
    (i) => !i.includes('type="checkbox"'),
  );
  expect(inputs).toHaveLength(2);
  for (const input of inputs) expect(input).toContain("required");
});

it("login labels the fields «Correo» and «Contraseña»", () => {
  const html = login(true, "password");
  expect(html).toContain('<span class="field-label">Correo</span>');
  expect(html).toContain('<span class="field-label">Contraseña</span>');
  // The accessible name stays the longer one: it contains the visible text.
  expect(html).toContain('aria-label="Correo electrónico"');
});

it("login keeps the sign-up and agenda links; recovery opens with the password", () => {
  const first = login();
  expect(first).toContain("¿No tenés cuenta?");
  expect(first).toContain('href="/registro">Crear cuenta</a>');
  expect(first).toContain('href="/">Ver agenda de reuniones</a>');
  // The long «¿Primera vez? Si te invitaron…» note is gone from the login.
  expect(text(first)).not.toContain("Admin revisa tu cuenta");
  expect(first).not.toContain("Olvidé mi contraseña");
  const second = login(true, "password");
  expect(second).toContain('href="/recuperar">Olvidé mi contraseña</a>');
  expect(second).toContain("Mostrar");
});

it.each(["signup", "recover"] as const)(
  "%s has its own title, a back link and no asterisks",
  (mode) => {
    const html = renderToStaticMarkup(createElement(AuthForm, { mode }));
    expect(html).not.toContain("required-mark");
    expect(html).not.toContain("Entrá a tu equipo");
    expect(html).toContain('href="/ingresar"');
  },
);

it("every auth form turns off the browser's own validation bubble", () => {
  for (const mode of ["login", "signup", "recover", "update"] as const)
    expect(render(mode)).toMatch(/<form[^>]*noValidate/);
});

it("sign-up uses a title and a button that differ", () => {
  const html = render("signup");
  expect(html).toMatch(/<h1[^>]*>Crear cuenta<\/h1>/);
  expect(html).toMatch(/<button[^>]*>Crear mi cuenta<\/button>/);
});

it("choosing a password shows the two rules as ticks that switch on", () => {
  const html = renderToStaticMarkup(
    createElement(AuthForm, {
      mode: "update",
      accountEmail: "lucia@ejemplo.org",
    }),
  );
  expect(html).toContain("10 caracteres o más");
  expect(html).toContain("No es común");
  expect(html).toContain("Para <strong>lucia@ejemplo.org</strong>");
  expect(html).toContain("Guardar contraseña");
});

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
  expect(html).toContain("Mínimo 10 caracteres. Una frase larga es mejor.");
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
  expect(names(login(false, "password"))).toEqual(["email", "password"]);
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

const NOTE = "Admin revisa tu cuenta, salvo que te hayan invitado.";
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
      createElement(AuthForm, {
        mode,
        googleEnabled: false,
        initialStep: "password",
      }),
    ).match(/<input[^>]*name="password"[^>]*>/)?.[0] ?? "";
  expect(field("login")).not.toContain("minLength");
  expect(field("login")).not.toContain("minlength");
  expect(field("signup")).toMatch(/minlength="10"/i);
  expect(field("update")).toMatch(/minlength="10"/i);
});
