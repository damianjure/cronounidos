import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  pwned: vi.fn(),
  probeSignIn: vi.fn(),
  probeSignOut: vi.fn(),
  createClient: vi.fn(),
  update: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("@/lib/password-breach", () => ({ pwnedCount: m.pwned }));
vi.mock("@supabase/supabase-js", () => ({ createClient: m.createClient }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    auth: { updateUser: m.update, signOut: m.signOut },
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
import { changePassword } from "@/app/cambiar-clave/actions";
import { ChangePasswordForm } from "../src/components/change-password-form";
import { hasPassword, signedInRecently } from "../src/lib/password-account";

const withPasswordUser = {
  id: "u1",
  email: "carolina@example.invalid",
  app_metadata: { providers: ["email"] },
  user_metadata: { display_name: "Carolina Benitez" },
  last_sign_in_at: "2020-01-01T00:00:00Z",
};
const googleUser = (lastSignIn: string) => ({
  id: "u1",
  email: "carolina@example.invalid",
  app_metadata: { providers: ["google"] },
  user_metadata: {},
  last_sign_in_at: lastSignIn,
});
const NEW = "una-frase-larga-y-propia";
function form(over: Record<string, string> = {}) {
  const f = new FormData();
  const data = {
    current: "mi-clave-actual-1",
    password: NEW,
    passwordConfirm: NEW,
    ...over,
  };
  for (const [k, v] of Object.entries(data)) f.set(k, v);
  return f;
}
const run = (f = form()) => changePassword({ message: "" }, f);

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  m.access.mockResolvedValue({ state: "approved", user: withPasswordUser });
  m.pwned.mockResolvedValue(0);
  m.probeSignIn.mockResolvedValue({ error: null });
  m.probeSignOut.mockResolvedValue({ error: null });
  m.createClient.mockReturnValue({
    auth: { signInWithPassword: m.probeSignIn, signOut: m.probeSignOut },
  });
  m.update.mockResolvedValue({ error: null });
  m.signOut.mockResolvedValue({ error: null });
});

it("an anonymous visitor is sent to sign in and nothing is checked", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  await expect(run()).rejects.toThrow("redirect:/ingresar");
  expect(m.probeSignIn).not.toHaveBeenCalled();
});
it("changes the password after confirming the current one, then closes the other sessions", async () => {
  const r = await run();
  expect(r.ok).toBe(true);
  expect(r.message).toMatch(/cerramos las demás sesiones/i);
  expect(m.probeSignIn).toHaveBeenCalledWith({
    email: "carolina@example.invalid",
    password: "mi-clave-actual-1",
  });
  expect(m.update).toHaveBeenCalledWith({ password: NEW });
  expect(m.signOut).toHaveBeenCalledWith({ scope: "others" });
});
it("the probe never keeps a session and only ever closes its own (never the global scope)", async () => {
  await run();
  expect(m.createClient).toHaveBeenCalledWith(
    "https://example.supabase.co",
    "test-publishable",
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
  expect(m.probeSignOut).toHaveBeenCalledWith({ scope: "local" });
});
it("a wrong current password is a field error and nothing changes", async () => {
  m.probeSignIn.mockResolvedValue({
    error: { code: "invalid_credentials", message: "raw" },
  });
  const r = await run();
  expect(r.fieldErrors?.current).toBe("La contraseña actual no es correcta.");
  expect(m.update).not.toHaveBeenCalled();
  expect(m.signOut).not.toHaveBeenCalled();
  expect(m.probeSignOut).toHaveBeenCalledWith({ scope: "local" });
});
it("if the current password cannot be checked (limit, outage) it says so and changes nothing", async () => {
  m.probeSignIn.mockResolvedValue({
    error: { code: "over_request_rate_limit", message: "raw" },
  });
  const r = await run();
  expect(r.message).toMatch(/No pudimos comprobar/);
  expect(m.update).not.toHaveBeenCalled();
});
it("asks for the current password", async () => {
  const r = await run(form({ current: "" }));
  expect(r.fieldErrors?.current).toBeDefined();
  expect(m.probeSignIn).not.toHaveBeenCalled();
});
it("rejects a new password equal to the current one before any request", async () => {
  const r = await run(form({ current: NEW }));
  expect(r.fieldErrors?.password).toMatch(/distinta de la actual/);
  expect(m.probeSignIn).not.toHaveBeenCalled();
});
it.each([
  ["too short", { password: "corta1", passwordConfirm: "corta1" }, "password"],
  [
    "different repetitions",
    { passwordConfirm: "otra-cosa-distinta-1" },
    "passwordConfirm",
  ],
  [
    "common",
    { password: "Password2026!", passwordConfirm: "Password2026!" },
    "password",
  ],
  [
    "with the name",
    { password: "carolina-2026", passwordConfirm: "carolina-2026" },
    "password",
  ],
])("the same rules as sign-up apply: %s", async (_n, over, field) => {
  const r = await run(form(over));
  expect(r.fieldErrors?.[field]).toBeDefined();
  // The cheap local checks come first, so no sign-in attempt is spent on them.
  expect(m.probeSignIn).not.toHaveBeenCalled();
  expect(m.update).not.toHaveBeenCalled();
});
it("rejects a leaked password", async () => {
  m.pwned.mockResolvedValue(42);
  const r = await run();
  expect(r.fieldErrors?.password).toMatch(/filtraciones/);
  expect(m.update).not.toHaveBeenCalled();
});
it.each([
  ["same_password", /distinta de la actual/],
  ["weak_password", /demasiado débil/],
])("translates Supabase's %s next to the field", async (code, text) => {
  m.update.mockResolvedValue({ error: { code, message: "raw", reasons: [] } });
  const r = await run();
  expect(r.fieldErrors?.password).toMatch(text);
  expect(JSON.stringify(r)).not.toContain("raw");
  expect(m.signOut).not.toHaveBeenCalled();
});
it("an old session that Supabase wants re-authenticated gets a clear instruction", async () => {
  m.update.mockResolvedValue({ error: { code: "reauthentication_needed" } });
  const r = await run();
  expect(r.message).toMatch(/cerrá sesión, volvé a ingresar/);
  expect(m.signOut).not.toHaveBeenCalled();
});
it("a failure closing the other sessions does not undo the change", async () => {
  m.signOut.mockResolvedValue({ error: { message: "x" } });
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  expect((await run()).ok).toBe(true);
});

it("a Google-only account with a recent sign-in can add a password without a current one", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    user: googleUser(new Date().toISOString()),
  });
  const r = await run(form({ current: "" }));
  expect(r.ok).toBe(true);
  expect(r.message).toMatch(/correo y contraseña/);
  expect(m.probeSignIn).not.toHaveBeenCalled();
  expect(m.update).toHaveBeenCalledWith({ password: NEW });
});
it("a Google-only account that signed in a while ago is asked to sign in again", async () => {
  m.access.mockResolvedValue({
    state: "approved",
    user: googleUser(new Date(Date.now() - 60 * 60_000).toISOString()),
  });
  const r = await run(form({ current: "" }));
  expect(r.message).toMatch(/volvé a entrar con Google/);
  expect(m.update).not.toHaveBeenCalled();
});

it("password-account: provider detection and the recent sign-in window", () => {
  expect(hasPassword(withPasswordUser)).toBe(true);
  expect(hasPassword(googleUser("x"))).toBe(false);
  expect(hasPassword({ identities: [{ provider: "email" }] })).toBe(true);
  expect(hasPassword({})).toBe(false);
  const now = Date.parse("2026-11-03T12:00:00Z");
  expect(
    signedInRecently({ last_sign_in_at: "2026-11-03T11:55:00Z" }, now),
  ).toBe(true);
  expect(
    signedInRecently({ last_sign_in_at: "2026-11-03T11:40:00Z" }, now),
  ).toBe(false);
  expect(signedInRecently({}, now)).toBe(false);
  expect(signedInRecently({ last_sign_in_at: "no es una fecha" }, now)).toBe(
    false,
  );
});

const render = (withPassword: boolean) =>
  renderToStaticMarkup(createElement(ChangePasswordForm, { withPassword }));
const names = (html: string) =>
  [...html.matchAll(/<input[^>]*name="([^"]+)"/g)].map((x) => x[1]);
it("the form asks for the current password only when there is one", () => {
  expect(names(render(true))).toEqual([
    "current",
    "password",
    "passwordConfirm",
  ]);
  expect(names(render(false))).toEqual(["password", "passwordConfirm"]);
  expect(render(true)).toContain("Cambiar contraseña");
  expect(render(false)).toContain("Agregar contraseña");
});
it("marks the fields for password managers and lets the person see what they type", () => {
  const html = render(true);
  expect(html).toMatch(
    /name="current"[^>]*autoComplete="current-password"|autoComplete="current-password"[^>]*name="current"/,
  );
  expect(html.match(/autoComplete="new-password"/g)).toHaveLength(2);
  expect(html).toContain("Mostrar contraseñas");
});
