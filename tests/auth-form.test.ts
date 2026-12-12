import { createElement } from "react";
import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/app/auth/actions", () => ({
  authAction: vi.fn(),
  googleSignIn: vi.fn(),
}));
const form = vi.hoisted(() => ({
  state: { message: "" } as {
    message: string;
    ok?: boolean;
    fieldErrors?: Record<string, string>;
  },
}));
vi.mock("@/components/action-form", () => ({
  useHandSubmit: () => ({
    state: form.state,
    pending: false,
    onSubmit: vi.fn(),
  }),
}));
import { AuthForm, RecoverSent } from "../src/components/auth-form";

const text = (html: string) => html.replace(/<[^>]+>/g, "");
const names = (html: string) =>
  [...html.matchAll(/<input[^>]*name="([^"]+)"/g)].map((m) => m[1]);
const login = (googleEnabled = true) =>
  renderToStaticMarkup(
    createElement(AuthForm, { mode: "login", googleEnabled }),
  );

it("login greets the team and has one button that enters", () => {
  const html = login();
  expect(html).toMatch(/<h1[^>]*>Entrá a tu equipo<\/h1>/);
  expect(html).toMatch(/<button[^>]*>Ingresar<\/button>/);
  expect(html).not.toContain("Continuar con mi correo");
});

it("login shows the email and the password together, email first, both editable", () => {
  const html = login(false);
  expect(names(html)).toEqual(["email", "password"]);
  expect(html.match(/<input[^>]*name="email"[^>]*>/)?.[0]).not.toContain(
    "readOnly",
  );
  expect(html).not.toContain("Cambiar correo");
  expect(html.indexOf('name="email"')).toBeLessThan(
    html.indexOf('name="password"'),
  );
});

it("login puts «Olvidé mi contraseña» in the password label row, before the field", () => {
  const html = login(false);
  const link = html.indexOf('href="/recuperar">Olvidé mi contraseña</a>');
  expect(link).toBeGreaterThan(
    html.indexOf('<span class="field-label">Contraseña'),
  );
  expect(link).toBeLessThan(html.indexOf('name="password"'));
});

it("login has the eye toggle inside the password field, named for screen readers", () => {
  const html = login(false);
  expect(html).toContain('aria-label="Mostrar contraseña"');
  expect(html).toContain("auth-eye");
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
  const html = login(true);
  expect(html).not.toContain("required-mark");
  expect(html).not.toContain("required-legend");
  const inputs = (html.match(/<input[^>]*>/g) ?? []).filter(
    (i) => !i.includes('type="checkbox"'),
  );
  expect(inputs).toHaveLength(2);
  for (const input of inputs) expect(input).toContain("required");
});

it("login labels the fields «Correo» and «Contraseña»", () => {
  const html = login(true);
  expect(html).toContain('<span class="field-label">Correo</span>');
  expect(html).toContain('<span class="field-label">Contraseña</span>');
  // The accessible name stays the longer one: it contains the visible text.
  expect(html).toContain('aria-label="Correo electrónico"');
});

it("login keeps the sign-up and agenda links", () => {
  const first = login();
  expect(first).toContain("¿No tenés cuenta?");
  expect(first).toContain('href="/registro">Crear cuenta</a>');
  expect(first).toContain('href="/">Ver agenda de reuniones</a>');
  // The long «¿Primera vez? Si te invitaron…» note is gone from the login.
  expect(text(first)).not.toContain("Admin revisa tu cuenta");
  expect(first).toContain('href="/recuperar">Olvidé mi contraseña</a>');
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
  expect(names(login(false))).toEqual(["email", "password"]);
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
      createElement(AuthForm, { mode, googleEnabled: false }),
    ).match(/<input[^>]*name="password"[^>]*>/)?.[0] ?? "";
  expect(field("login")).not.toContain("minLength");
  expect(field("login")).not.toContain("minlength");
  expect(field("signup")).toMatch(/minlength="10"/i);
  expect(field("update")).toMatch(/minlength="10"/i);
});

const answered = (
  state: typeof form.state,
  mode: "recover" | "login" | "signup",
) => {
  form.state = state;
  try {
    return render(mode);
  } finally {
    form.state = { message: "" };
  }
};

it("a field error is said once: under the field, not again in the form box", () => {
  const html = answered(
    {
      message: "Ingresá un correo válido.",
      fieldErrors: { email: "Ingresá un correo válido." },
    },
    "recover",
  );
  expect(text(html).split("Ingresá un correo válido.")).toHaveLength(2);
  expect(html).not.toContain("form-message");
});

it("an error that belongs to no field still shows in the form box", () => {
  const html = answered(
    { message: "No se pudo enviar el correo. Intentá nuevamente." },
    "recover",
  );
  expect(html).toContain("form-message");
});

it("recovery says what it will do before sending", () => {
  expect(render("recover")).toContain(
    "Escribí tu correo y te mandamos un enlace.",
  );
});

it("once sent, a «check your mail» screen replaces the recovery form", () => {
  const html = answered(
    { ok: true, message: "Si existe una cuenta para ese correo…" },
    "recover",
  );
  expect(html).toMatch(/<h1[^>]*>Revisá tu correo<\/h1>/);
  expect(html).not.toContain('type="email"');
  expect(html).not.toContain("Enviar enlace");
});

it("the sent screen names the address, waits 60 s to resend and offers both ways out", () => {
  const html = renderToStaticMarkup(
    createElement(RecoverSent, {
      email: "persona@ejemplo.org",
      pending: false,
      onOtherEmail: vi.fn(),
    }),
  );
  expect(text(html)).toContain(
    "Si persona@ejemplo.org tiene cuenta, te llega un enlace. Mirá también en Spam.",
  );
  expect(html).toMatch(/<button[^>]*disabled[^>]*>Reenviar en 60 s<\/button>/);
  expect(html).toContain("Usar otro correo");
  expect(html).toContain('href="/ingresar"');
});

it("choosing a new password has the eye and warns about the other devices", () => {
  const html = render("update");
  expect(html).toContain("auth-eye");
  expect(html).not.toContain(">Mostrar<");
  expect(html).toContain(
    "Al guardar, se cierran tus sesiones en otros dispositivos.",
  );
});

it("a failed resend says why without leaving the sent screen", () => {
  const html = renderToStaticMarkup(
    createElement(RecoverSent, {
      email: "persona@ejemplo.org",
      pending: false,
      problem: "Hubo demasiados intentos.",
      onOtherEmail: vi.fn(),
    }),
  );
  expect(html).toContain("Revisá tu correo");
  expect(html).toMatch(/role="alert"[^>]*>Hubo demasiados intentos\./);
});

it("«Usar otro correo» waits while the link is being resent", () => {
  const html = renderToStaticMarkup(
    createElement(RecoverSent, {
      email: "persona@ejemplo.org",
      pending: true,
      onOtherEmail: vi.fn(),
    }),
  );
  expect(html).toMatch(/<button[^>]*disabled[^>]*>Usar otro correo<\/button>/);
});
