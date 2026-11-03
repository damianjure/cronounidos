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
  const inputs = html.match(/<input[^>]*>/g) ?? [];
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
    "¿Primera vez? Un líder aprueba tu cuenta antes de que puedas entrar.",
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
