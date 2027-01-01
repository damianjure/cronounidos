import { it, expect, vi, beforeEach } from "vitest";
const mocks = vi.hoisted(() => ({
  pwned: vi.fn(),
  cookieSet: vi.fn(),
  cookieDelete: vi.fn(),
  cookieGet: vi.fn(() => ({ value: "1" })),
  headerGet: vi.fn(),
  getUser: vi.fn(),
  getClaims: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  signup: vi.fn(),
  login: vi.fn(),
  recover: vi.fn(),
  update: vi.fn(),
  signout: vi.fn(),
  verifyOtp: vi.fn(),
  exchangeCode: vi.fn(),
  oauth: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock("next/headers", () => ({
  headers: async () => ({ get: mocks.headerGet }),
  cookies: async () => ({
    set: mocks.cookieSet,
    get: mocks.cookieGet,
    delete: mocks.cookieDelete,
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/password-breach", () => ({ pwnedCount: mocks.pwned }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    auth: {
      getUser: mocks.getUser,
      getClaims: mocks.getClaims,
      signUp: mocks.signup,
      signInWithPassword: mocks.login,
      resetPasswordForEmail: mocks.recover,
      updateUser: mocks.update,
      signOut: mocks.signout,
      verifyOtp: mocks.verifyOtp,
      exchangeCodeForSession: mocks.exchangeCode,
      signInWithOAuth: mocks.oauth,
    },
    from: mocks.from,
    rpc: mocks.rpc,
  }),
}));
import {
  accessContext,
  enforceProfileGate,
  requireAccess,
  requireAdmin,
} from "@/lib/auth";
import {
  confirmLink,
  googleSignIn,
  authAction,
  requestAccess,
  requestAccountReview,
  signOut,
} from "@/app/auth/actions";
import { GET as confirmEmail } from "@/app/auth/confirm/route";
import { GET as callback } from "@/app/auth/callback/route";
import { NextRequest } from "next/server";
const form = (
  email = "ficticio@example.invalid",
  password = "una-frase-larga-y-propia",
) => {
  const f = new FormData();
  f.set("email", email);
  f.set("password", password);
  f.set("passwordConfirm", password);
  return f;
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.pwned.mockResolvedValue(0);
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  vi.stubEnv("APP_URL", "https://chrono.example.invalid");
  mocks.getUser.mockResolvedValue({
    data: { user: { id: "test-id", email: "ficticio@example.invalid" } },
    error: null,
  });
  mocks.rpc.mockResolvedValue({ data: true, error: null });
  for (const fn of [
    mocks.signup,
    mocks.login,
    mocks.recover,
    mocks.update,
    mocks.signout,
    mocks.verifyOtp,
    mocks.exchangeCode,
  ])
    fn.mockResolvedValue({ error: null });
  mocks.from.mockImplementation((table: string) => {
    const result =
      table === "memberships"
        ? { data: [{ org_id: "org-a", status: "approved" }], error: null }
        : { data: { approved_at: "2026-10-14" }, error: null };
    const query = {
      select: () => query,
      eq: () => query,
      order: async () => result,
      maybeSingle: async () => result,
    };
    return query;
  });
});
it("abrir el enlace del correo solo lleva a la página con el botón: no lo gasta", async () => {
  const request = new NextRequest(
    "http://localhost:3105/auth/confirm?token_hash=fake-token-1234&type=invite",
  );
  const response = await confirmEmail(request);
  expect(response.headers.get("location")).toBe(
    "https://chrono.example.invalid/confirmar-enlace?token_hash=fake-token-1234&type=invite",
  );
  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  // A scanner doing a GET must leave the single-use link intact.
  expect(mocks.verifyOtp).not.toHaveBeenCalled();
});
it.each([
  ["sin token", "type=invite"],
  ["sin tipo", "token_hash=fake-token-1234"],
  ["tipo desconocido", "token_hash=fake-token-1234&type=magiclink"],
  ["token con caracteres raros", "token_hash=%3Cscript%3E123456&type=invite"],
  ["token demasiado corto", "token_hash=abc&type=invite"],
])(
  "enlace de correo %s va a «pedir otro» sin consultar a Supabase",
  async (_n, query) => {
    const response = await confirmEmail(
      new NextRequest(`http://localhost:3105/auth/confirm?${query}`),
    );
    expect(response.headers.get("location")).toBe(
      "https://chrono.example.invalid/ingresar?error=enlace",
    );
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  },
);
const confirmForm = (token = "fake-token-1234", type = "recovery") => {
  const f = new FormData();
  f.set("token_hash", token);
  f.set("type", type);
  return f;
};
it.each([
  ["recovery", "/actualizar-clave"],
  ["invite", "/actualizar-clave"],
  ["signup", "/inicio"],
  ["email", "/inicio"],
])("el botón verifica el enlace (%s) y sigue a %s", async (type, next) => {
  await expect(
    confirmLink(confirmForm("fake-token-1234", type)),
  ).rejects.toThrow(`redirect:${next}`);
  expect(mocks.verifyOtp).toHaveBeenCalledWith({
    token_hash: "fake-token-1234",
    type,
  });
  // The previous identity's offline copy is hidden before the session changes.
  expect(mocks.cookieSet).toHaveBeenCalledWith(
    expect.objectContaining({ name: "crono-offline-identity-root" }),
  );
});
it("si el enlace ya se usó o venció, el botón lleva a pedir otro", async () => {
  mocks.verifyOtp.mockResolvedValue({ error: { code: "otp_expired" } });
  await expect(confirmLink(confirmForm())).rejects.toThrow(
    "redirect:/ingresar?error=enlace",
  );
});
it("el modo update exige la marca que deja un enlace de recuperación: una sesión cualquiera no basta (AUTH-3)", async () => {
  mocks.cookieGet.mockReturnValueOnce(undefined as never);
  const f = new FormData();
  f.set("password", "Una-clave-larga-y-rara-93");
  const result = await authAction("update", { message: "" }, f);
  expect(result.message).toMatch(/venció/);
  expect(mocks.update).not.toHaveBeenCalled();
});
it("al verificar un enlace de recuperación se deja la marca de 15 min (AUTH-3)", async () => {
  mocks.verifyOtp.mockResolvedValue({ error: null });
  mocks.cookieSet.mockClear();
  await expect(confirmLink(confirmForm())).rejects.toThrow(
    "redirect:/actualizar-clave",
  );
  expect(mocks.cookieSet).toHaveBeenCalledWith(
    expect.objectContaining({
      name: "crono-password-reset",
      maxAge: 900,
      httpOnly: true,
    }),
  );
});
it("si Supabase está caído o limita, no se dice que el enlace es inválido (AUTH-4)", async () => {
  for (const error of [
    { status: 503 },
    { status: 429 },
    { name: "AuthRetryableFetchError", status: 0 },
  ]) {
    mocks.verifyOtp.mockResolvedValue({ error });
    await expect(confirmLink(confirmForm())).rejects.toThrow(
      "redirect:/ingresar?error=servicio",
    );
  }
});
it("el botón rechaza un tipo o un token inválido sin llamar a Supabase", async () => {
  await expect(confirmLink(confirmForm("x", "recovery"))).rejects.toThrow(
    "redirect:/ingresar?error=enlace",
  );
  await expect(
    confirmLink(confirmForm("fake-token-1234", "magiclink")),
  ).rejects.toThrow("redirect:/ingresar?error=enlace");
  expect(mocks.verifyOtp).not.toHaveBeenCalled();
});
it("el botón sin backend configurado no consulta nada", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  await expect(confirmLink(confirmForm())).rejects.toThrow(
    "redirect:/ingresar?error=configuracion",
  );
  expect(mocks.verifyOtp).not.toHaveBeenCalled();
});
it("callback PKCE usa APP_URL canónica", async () => {
  const response = await callback(
    new NextRequest("http://localhost:3105/auth/callback?code=fake-code"),
  );
  expect(response.headers.get("location")).toBe(
    "https://chrono.example.invalid/inicio",
  );
  expect(mocks.exchangeCode).toHaveBeenCalledWith("fake-code");
});
it("acceso no configurado nunca consulta backend", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  expect(await requireAccess()).toEqual({ state: "unconfigured" });
  expect(mocks.getUser).not.toHaveBeenCalled();
});
it("valida usuario en servidor y devuelve membresía aprobada", async () => {
  expect(await accessContext()).toMatchObject({
    state: "approved",
    orgId: "org-a",
  });
  expect(mocks.getUser).toHaveBeenCalledOnce();
});
it("membresía nombra la FK de organizations porque area_roles abre un segundo camino (PGRST201)", async () => {
  const selects: string[] = [];
  mocks.from.mockImplementation((table: string) => {
    const result =
      table === "memberships"
        ? { data: [{ org_id: "org-a", status: "approved" }], error: null }
        : { data: { approved_at: "2026-10-14" }, error: null };
    const query = {
      select: (columns: string) => {
        if (table === "memberships") selects.push(columns);
        return query;
      },
      eq: () => query,
      order: async () => result,
      maybeSingle: async () => result,
    };
    return query;
  });
  await accessContext();
  expect(selects).toEqual([
    "org_id,status,organizations!memberships_org_id_fkey(name)",
  ]);
});
it("verifica identidad primero y consulta membresía/perfil en paralelo sin caché compartida", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const starts: number[] = [];
  const wait = (result: unknown) =>
    new Promise((resolve) => setTimeout(() => resolve(result), 40));
  mocks.getUser.mockImplementation(() =>
    wait({ data: { user: { id: "test-id" } }, error: null }),
  );
  mocks.from.mockImplementation((table: string) => {
    starts.push(Date.now());
    const q = {
      select: () => q,
      eq: () => q,
      order: () => wait({ data: [{ org_id: "org-a" }], error: null }),
      maybeSingle: () =>
        wait({ data: { approved_at: "2026-10-14" }, error: null }),
    };
    expect(["memberships", "profiles"]).toContain(table);
    return q;
  });
  try {
    const request = accessContext();
    await vi.runAllTimersAsync();
    expect(await request).toMatchObject({ state: "approved", orgId: "org-a" });
    expect(starts).toEqual([40, 40]);
    expect(Date.now()).toBe(80);
  } finally {
    vi.useRealTimers();
  }
});
it("sin usuario exige login", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  await expect(requireAccess()).rejects.toThrow("redirect:/ingresar");
});
it("el primer ingreso conserva la ruta interna sin aviso de sesión vencida", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-path" ? "/respuestas?tab=confirmar" : null,
  );
  await expect(requireAccess()).rejects.toThrow(
    "redirect:/ingresar?volver=%2Frespuestas%3Ftab%3Dconfirmar",
  );
});
it("membresía aprobada pero perfil sin aprobación exige aprobación", async () => {
  mocks.from.mockImplementation((table: string) => {
    const result =
      table === "profiles"
        ? { data: { approved_at: null }, error: null }
        : { data: [{ org_id: "org-a" }], error: null };
    const q = {
      select: () => q,
      eq: () => q,
      order: async () => result,
      maybeSingle: async () => result,
    };
    return q;
  });
  await expect(requireAccess()).rejects.toThrow("redirect:/pendiente");
});
function approvedProfile(completed: string | null) {
  mocks.from.mockImplementation((table: string) => {
    const result =
      table === "profiles"
        ? {
            data: {
              approved_at: "2026-10-14",
              profile_completed_at: completed,
            },
            error: null,
          }
        : { data: [{ org_id: "org-a" }], error: null };
    const q = {
      select: () => q,
      eq: () => q,
      order: async () => result,
      maybeSingle: async () => result,
    };
    return q;
  });
}
it("un perfil aprobado sin datos va a completarlos y vuelve al enlace", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  approvedProfile(null);
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-path" ? "/personas?view=por-aprobar" : null,
  );
  await expect(requireAccess()).rejects.toThrow(
    "redirect:/completar-perfil?volver=%2Fpersonas%3Fview%3Dpor-aprobar",
  );
});
it("«Completá tus datos» no se redirige a sí misma", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  approvedProfile(null);
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-path" ? "/completar-perfil?volver=%2Fpersonas" : null,
  );
  await expect(requireAccess()).resolves.toMatchObject({ state: "approved" });
});
it("un perfil ya completo pasa sin desvío", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  approvedProfile("2026-11-01");
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-path" ? "/personas" : null,
  );
  await expect(requireAccess()).resolves.toMatchObject({ state: "approved" });
});
it("si no se puede saber, no se bloquea: es comodidad, no control de acceso", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: { id: "u1" } },
    error: null,
  });
  approvedProfile(undefined as unknown as null);
  await expect(requireAccess()).resolves.toMatchObject({ state: "approved" });
});
// Verificación independiente del PR #367: `/mas` y `/cuenta` leen `accessContext`
// y no pasaban por la puerta de «Completá tus datos». La puerta ahora se puede
// pedir sola, para las páginas que no usan `requireAccess`.
const gateAccess = (profileComplete: boolean | null) => ({
  state: "approved" as const,
  profileComplete,
  user: { id: "u1" },
  client: { from: mocks.from } as never,
});
it("enforceProfileGate: perfil incompleto manda a completarlo y vuelve a la página", async () => {
  approvedProfile(null);
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-path" ? "/cuenta" : null,
  );
  await expect(enforceProfileGate(gateAccess(false))).rejects.toThrow(
    "redirect:/completar-perfil?volver=%2Fcuenta",
  );
});
it("enforceProfileGate: perfil completo o desconocido no desvía", async () => {
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-path" ? "/mas" : null,
  );
  await expect(enforceProfileGate(gateAccess(true))).resolves.toBeUndefined();
  await expect(enforceProfileGate(gateAccess(null))).resolves.toBeUndefined();
});
it("enforceProfileGate: no se desvía a sí misma ni cierra la sesión", async () => {
  approvedProfile(null);
  for (const path of ["/completar-perfil?volver=%2Fmas", "/salida"]) {
    mocks.headerGet.mockImplementation((name: string) =>
      name === "x-crono-path" ? path : null,
    );
    await expect(
      enforceProfileGate(gateAccess(false)),
    ).resolves.toBeUndefined();
  }
});
it("errores de auth 5xx fallan cerrado", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: null },
    error: { status: 503 },
  });
  await expect(accessContext()).rejects.toThrow("verificar la sesión");
});
it("un fallo de red hacia Auth no se toma como sesión terminada", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: null },
    error: { name: "AuthRetryableFetchError", status: 0 },
  });
  await expect(accessContext()).rejects.toThrow("verificar la sesión");
});
it("el límite de tasa de Auth (429) tampoco cierra la sesión", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: null },
    error: { name: "AuthApiError", status: 429 },
  });
  await expect(accessContext()).rejects.toThrow("verificar la sesión");
});
it("un error reintentable sin status se toma como indisponibilidad", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: null },
    error: { name: "AuthRetryableFetchError" },
  });
  await expect(accessContext()).rejects.toThrow("verificar la sesión");
});
it("una sesión inválida sigue siendo anónima", async () => {
  mocks.getUser.mockResolvedValue({
    data: { user: null },
    error: { name: "AuthApiError", status: 400 },
  });
  await expect(accessContext()).resolves.toEqual({ state: "anonymous" });
});
it("error de RLS/schema no se silencia como lista vacía", async () => {
  const q = {
    select: () => q,
    eq: () => q,
    order: async () => ({ data: null, error: { message: "schema" } }),
    maybeSingle: async () => ({ data: null, error: null }),
  };
  mocks.from.mockReturnValue(q);
  await expect(accessContext()).rejects.toThrow("consultar tu acceso");
});
it("administración consulta permiso real, no metadata", async () => {
  mocks.rpc.mockResolvedValue({ data: false, error: null });
  await expect(requireAdmin("org-a")).rejects.toThrow("permiso de Admin");
  expect(mocks.rpc).toHaveBeenCalledWith("has_permission", {
    p_org: "org-a",
    p_permission: "administer",
    p_team: null,
  });
});
it("backend sin configurar informa antes de autenticar", async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  expect(await authAction("login", { message: "" }, form())).toMatchObject({
    message: expect.stringContaining("Avisá a Admin"),
  });
});
it("login valida datos y error no revela existencia de correo", async () => {
  expect(
    await authAction("login", { message: "" }, form("bad", "short")),
  ).toMatchObject({ message: expect.any(String) });
  expect(mocks.login).not.toHaveBeenCalled();
  mocks.login.mockResolvedValue({
    error: { code: "invalid_credentials", message: "private details" },
  });
  expect(await authAction("login", { message: "" }, form())).toEqual({
    message: "No pudimos ingresar. Revisá el correo y la contraseña.",
  });
});
// Not every refusal is a wrong password (owner, 28/12/2026). The errors come
// from the real client reading what Auth answers, so an upgrade that changes
// their shape shows up here.
const TOO_MANY = "Hubo demasiados intentos. Esperá unos minutos y reintentá.";
const DOWN =
  "El servicio no responde por ahora. No es por tu contraseña: reintentá en un momento.";
const WRONG = "No pudimos ingresar. Revisá el correo y la contraseña.";
const coded = (code: string) => JSON.stringify({ code: 400, error_code: code });
it.each([
  ["clave mala o correo sin cuenta", 400, coded("invalid_credentials"), WRONG],
  // Auth reports a banned account before it checks the password, so saying it
  // would tell anyone that the account exists.
  ["cuenta bloqueada", 400, coded("user_banned"), WRONG],
  [
    "correo sin confirmar",
    400,
    coded("email_not_confirmed"),
    "Falta confirmar tu correo. Abrí el enlace que te mandamos. Si no lo encontrás, usá «Olvidé mi contraseña».",
  ],
  ["límite con código", 429, coded("over_request_rate_limit"), TOO_MANY],
  ["límite sin código", 429, '{"message":"limit"}', TOO_MANY],
  ["falla del servicio", 500, coded("unexpected_failure"), DOWN],
  ["servicio caído, con una página", 502, "<html></html>", DOWN],
  ["respuesta ilegible", 200, "<html></html>", DOWN],
  ["proyecto limitado por su plan", 402, '{"message":"restricted"}', DOWN],
  ["ingreso con correo apagado", 422, coded("email_provider_disabled"), DOWN],
  ["sin red", 0, "", DOWN],
])("login dice qué pasó: %s", async (_case, status, body, message) => {
  const { createClient } = await vi.importActual<
    typeof import("@supabase/supabase-js")
  >("@supabase/supabase-js");
  const client = createClient("http://127.0.0.1:1", "key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async () => {
        if (!status) throw new TypeError("fetch failed");
        return new Response(body, { status });
      },
    },
  });
  mocks.login.mockImplementation((input) =>
    client.auth.signInWithPassword(input),
  );
  expect(await authAction("login", { message: "" }, form())).toEqual({
    message,
  });
});
it("login correcto redirige a ruta fija", async () => {
  await expect(authAction("login", { message: "" }, form())).rejects.toThrow(
    "redirect:/inicio",
  );
});
it("signup usa APP_URL fija y no otorga membresía", async () => {
  expect(await authAction("signup", { message: "" }, form())).toMatchObject({
    ok: true,
  });
  expect(mocks.signup).toHaveBeenCalledWith(
    expect.objectContaining({
      options: {
        emailRedirectTo: "https://chrono.example.invalid/auth/confirm",
      },
    }),
  );
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("signup sin APP_URL no envía mail", async () => {
  vi.stubEnv("APP_URL", "");
  expect(await authAction("signup", { message: "" }, form())).toMatchObject({
    message: expect.stringContaining("Avisá a Admin"),
  });
  expect(mocks.signup).not.toHaveBeenCalled();
});
it("signup error no dice que el correo ya existe", async () => {
  mocks.signup.mockResolvedValue({ error: { message: "already exists" } });
  expect(await authAction("signup", { message: "" }, form())).toEqual({
    message: "No se pudo registrar la cuenta. Verificá los datos. Reintentá.",
  });
});
it("recuperación tiene respuesta genérica y callback fijo", async () => {
  expect(await authAction("recover", { message: "" }, form())).toMatchObject({
    ok: true,
    message: expect.stringContaining("Si existe"),
  });
  expect(mocks.recover).toHaveBeenCalledWith("ficticio@example.invalid", {
    redirectTo: "https://chrono.example.invalid/auth/confirm",
  });
});
it("recuperación rechaza correo inválido", async () => {
  expect(await authAction("recover", { message: "" }, form("bad"))).toEqual({
    message: "Ingresá un correo válido.",
    fieldErrors: { email: "Ingresá un correo válido." },
  });
  expect(mocks.recover).not.toHaveBeenCalled();
});
it("actualizar clave exige sesión validada", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  expect(await authAction("update", { message: "" }, form())).toEqual({
    message: "El enlace venció. Pedí uno nuevo.",
  });
  expect(mocks.update).not.toHaveBeenCalled();
});
it("actualizar clave con sesión válida redirige", async () => {
  await expect(authAction("update", { message: "" }, form())).rejects.toThrow(
    "redirect:/inicio",
  );
  expect(mocks.update).toHaveBeenCalledWith({
    password: "una-frase-larga-y-propia",
  });
});
/** The password step for an account whose own rows read like this. */
function accountRows(
  memberships: { status: string; rejected_at?: string | null }[],
  profile: Record<string, unknown> | null,
) {
  mocks.from.mockImplementation((table: string) => {
    const result = {
      data: table === "memberships" ? memberships : profile,
      error: null,
    };
    const query = {
      select: () => query,
      eq: () => query,
      order: async () => result,
      maybeSingle: async () => result,
    };
    return query;
  });
  // No team link kept: only the mark of the recovery link.
  mocks.cookieGet.mockImplementation(((name: string) =>
    name === "crono-password-reset" ? { value: "1" } : undefined) as never);
}
const savePassword = () => authAction("update", { message: "" }, form());
it("an invited person goes straight from the password to their data, in one redirect", async () => {
  accountRows([{ status: "pending" }], { profile_completed_at: null });
  mocks.rpc.mockResolvedValue({ data: { approved: true }, error: null });
  await expect(savePassword()).rejects.toThrow(
    "redirect:/completar-perfil?volver=%2Finicio",
  );
  expect(mocks.rpc).toHaveBeenCalledWith("claim_my_invitation");
});
it("an invited person whose data is complete goes straight to Inicio", async () => {
  accountRows([], { profile_completed_at: "2026-12-31" });
  mocks.rpc.mockResolvedValue({ data: { approved: true }, error: null });
  await expect(savePassword()).rejects.toThrow(/redirect:\/inicio$/);
  expect(mocks.rpc).toHaveBeenCalledWith("claim_my_invitation");
});
it.each([
  ["suspended", [{ status: "suspended" }]],
  ["refused", [{ status: "suspended", rejected_at: "2026-12-01" }]],
  ["already approved", [{ status: "approved" }]],
])(
  "the password step never claims for an account that is %s",
  async (_, rows) => {
    accountRows(rows, { profile_completed_at: null });
    await expect(savePassword()).rejects.toThrow(/redirect:\/inicio$/);
    expect(mocks.rpc).not.toHaveBeenCalledWith("claim_my_invitation");
  },
);
it("without an invitation, or when the claim fails, the password step goes on as before", async () => {
  accountRows([{ status: "pending" }], { profile_completed_at: null });
  mocks.rpc.mockResolvedValue({ data: { approved: false }, error: null });
  await expect(savePassword()).rejects.toThrow(/redirect:\/inicio$/);
  mocks.rpc.mockRejectedValue(new Error("network"));
  await expect(savePassword()).rejects.toThrow(/redirect:\/inicio$/);
});
it("a team link kept while signing in is still confirmed first", async () => {
  accountRows([{ status: "pending" }], { profile_completed_at: null });
  mocks.cookieGet.mockReturnValue({ value: "a".repeat(64) });
  await expect(savePassword()).rejects.toThrow(/redirect:\/inicio$/);
  expect(mocks.rpc).not.toHaveBeenCalledWith("claim_my_invitation");
});
it("solicitud de acceso usa la organización configurada en el servidor e ignora el formulario", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos-demo");
  const f = new FormData();
  f.set("slug", "slug-controlado-por-el-cliente");
  await expect(requestAccess(f)).rejects.toThrow(
    "redirect:/pendiente?solicitado=1",
  );
  expect(mocks.rpc).toHaveBeenCalledOnce();
  expect(mocks.rpc).toHaveBeenCalledWith("request_access", {
    p_slug: "unidos-demo",
  });
});
// F1-04 / F1-06: what the person's own membership says, as the database would
// answer it (the approved-only filter first, then the unfiltered own rows).
const ownMembership = (
  rows: { org_id: string; status: string; rejected_at?: string | null }[],
  options: { profileApproved?: boolean; ownError?: boolean } = {},
) => {
  const ownQueries: string[] = [];
  mocks.from.mockImplementation((table: string) => {
    const filters: Record<string, unknown> = {};
    const query = {
      select: (columns: string) => {
        if (table === "memberships") ownQueries.push(columns);
        return query;
      },
      eq: (column: string, value: unknown) => {
        filters[column] = value;
        return query;
      },
      order: async () =>
        options.ownError && !filters.status
          ? { data: null, error: { message: "boom" } }
          : {
              data: filters.status
                ? rows.filter((row) => row.status === filters.status)
                : rows,
              error: null,
            },
      maybeSingle: async () => ({
        data: { approved_at: options.profileApproved ? "2026-10-14" : null },
        error: null,
      }),
    };
    return query;
  });
  return ownQueries;
};
it.each([
  ["suspended", [{ org_id: "org-a", status: "suspended" }]],
  ["suspended", [{ org_id: "org-a", status: "suspended", rejected_at: null }]],
  [
    "rejected",
    [{ org_id: "org-a", status: "suspended", rejected_at: "2026-12-29" }],
  ],
  ["pending", [{ org_id: "org-a", status: "pending" }]],
  ["none", []],
] as const)(
  "una cuenta no aprobada sigue en state pending y expone su membresía (%s)",
  async (membership, rows) => {
    ownMembership([...rows]);
    expect(await accessContext()).toMatchObject({
      state: "pending",
      membership,
    });
  },
);
it("una membresía aprobada sin perfil aprobado no cuenta como solicitud ni suspensión", async () => {
  ownMembership([{ org_id: "org-a", status: "approved" }]);
  expect(await accessContext()).toMatchObject({
    state: "pending",
    membership: "none",
  });
});
it("suspendida en una organización gana sobre pendiente en otra", async () => {
  ownMembership([
    { org_id: "org-a", status: "pending" },
    { org_id: "org-b", status: "suspended" },
  ]);
  expect(await accessContext()).toMatchObject({ membership: "suspended" });
});
it("suspendida de verdad en una organización gana sobre no aprobada en otra", async () => {
  ownMembership([
    { org_id: "org-a", status: "suspended", rejected_at: "2026-12-29" },
    { org_id: "org-b", status: "suspended", rejected_at: null },
  ]);
  expect(await accessContext()).toMatchObject({ membership: "suspended" });
});
it("solicitud de acceso con la cuenta no aprobada no llama a request_access", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos");
  ownMembership([
    { org_id: "org-a", status: "suspended", rejected_at: "2026-12-29" },
  ]);
  await expect(requestAccess(new FormData())).rejects.toThrow(
    /^redirect:\/pendiente$/,
  );
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("si falla la lectura de la membresía propia, la página no se bloquea: igual que antes", async () => {
  ownMembership([{ org_id: "org-a", status: "suspended" }], {
    ownError: true,
  });
  const access = await accessContext();
  expect(access).toMatchObject({ state: "pending", membership: "none" });
});
it("una cuenta aprobada no cambia: ni consulta extra ni campo nuevo", async () => {
  const queries = ownMembership([{ org_id: "org-a", status: "approved" }], {
    profileApproved: true,
  });
  const access = await accessContext();
  expect(access).toMatchObject({ state: "approved", orgId: "org-a" });
  expect(access).not.toHaveProperty("membership");
  expect(queries).toHaveLength(1);
});
it("la cuenta anónima no cambia", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  await expect(accessContext()).resolves.toEqual({ state: "anonymous" });
});
it("solicitud de acceso con la membresía suspendida no llama a request_access ni dice «registrada»", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos");
  ownMembership([{ org_id: "org-a", status: "suspended" }]);
  await expect(requestAccess(new FormData())).rejects.toThrow(
    /^redirect:\/pendiente$/,
  );
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("solicitud de acceso con la membresía ya pendiente no repite el pedido ni el mensaje", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos");
  ownMembership([{ org_id: "org-a", status: "pending" }]);
  await expect(requestAccess(new FormData())).rejects.toThrow(
    /^redirect:\/pendiente$/,
  );
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("solicitud de acceso sin membresía sigue pidiendo acceso", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos");
  ownMembership([]);
  await expect(requestAccess(new FormData())).rejects.toThrow(
    "redirect:/pendiente?solicitado=1",
  );
  expect(mocks.rpc).toHaveBeenCalledWith("request_access", {
    p_slug: "unidos",
  });
});
it("si no se puede verificar la membresía, no promete «Solicitud registrada»", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos");
  mocks.getUser.mockResolvedValue({
    data: { user: null },
    error: { message: "offline", status: 503 },
  });
  await expect(requestAccess(new FormData())).rejects.toThrow(
    "redirect:/pendiente?error=solicitud",
  );
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it.each(["", "BAD", "x", "con espacio"])(
  "organización sin configurar o inválida (%j) falla cerrado sin llamar al backend",
  async (slug) => {
    vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", slug);
    await expect(requestAccess(new FormData())).rejects.toThrow(
      "redirect:/pendiente?error=configuracion",
    );
    expect(mocks.rpc).not.toHaveBeenCalled();
  },
);
it("logout no afirma éxito si Supabase falla", async () => {
  mocks.signout.mockResolvedValue({ error: { message: "offline" } });
  await expect(signOut()).rejects.toThrow("No se pudo cerrar la sesión");
});
// AUTH-7: when the server cannot close the session, the offline copy is still
// hidden on this device (a shared phone), without claiming «Sesión cerrada».
it("logout fallido igual oculta la copia sin conexión y no redirige a /salida", async () => {
  mocks.cookieSet.mockClear();
  mocks.signout.mockResolvedValue({ error: { message: "offline" } });
  await expect(signOut()).rejects.toThrow(/^No se pudo cerrar la sesión/);
  expect(mocks.cookieSet).toHaveBeenCalledWith(
    expect.objectContaining({ name: "crono-offline-identity-root", maxAge: 0 }),
  );
});
it("logout correcto lleva a limpieza de cachés", async () => {
  await expect(signOut()).rejects.toThrow("redirect:/salida");
  expect(mocks.cookieSet).toHaveBeenCalledWith(
    expect.objectContaining({ name: "crono-offline-identity-root", maxAge: 0 }),
  );
});

it("membresía vacía y perfil válido sigue pendiente", async () => {
  mocks.from.mockImplementation((table: string) => {
    const result =
      table === "memberships"
        ? { data: [], error: null }
        : { data: { approved_at: "2026-10-14" }, error: null };
    const q = {
      select: () => q,
      eq: () => q,
      order: async () => result,
      maybeSingle: async () => result,
    };
    return q;
  });
  expect(await accessContext()).toMatchObject({ state: "pending" });
});
it("error de perfil no se silencia", async () => {
  mocks.from.mockImplementation((table: string) => {
    const result =
      table === "profiles"
        ? { data: null, error: { message: "schema" } }
        : { data: [{ org_id: "org-a" }], error: null };
    const q = {
      select: () => q,
      eq: () => q,
      order: async () => result,
      maybeSingle: async () => result,
    };
    return q;
  });
  await expect(accessContext()).rejects.toThrow("consultar el perfil");
});
it("requireAdmin rechaza cuenta anónima antes de RPC", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  await expect(requireAdmin("org-a")).rejects.toThrow("Acceso no autorizado");
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("requireAdmin devuelve cliente solo con permiso válido", async () => {
  await expect(requireAdmin("org-a")).resolves.toMatchObject({
    rpc: expect.any(Function),
  });
});
it.each(["bad", "ftp://bad"])(
  "APP_URL inválida %s bloquea correos",
  async (url) => {
    vi.stubEnv("APP_URL", url);
    expect(await authAction("recover", { message: "" }, form())).toMatchObject({
      message: expect.stringContaining("Avisá a Admin"),
    });
  },
);
it("operación inválida se rechaza", async () => {
  expect(await authAction("invalid", { message: "" }, form())).toEqual({
    message: "Operación inválida.",
  });
});
it("error al recuperar correo se informa", async () => {
  mocks.recover.mockResolvedValue({ error: { message: "SMTP" } });
  expect(await authAction("recover", { message: "" }, form())).toEqual({
    message: "No se pudo enviar el correo. Reintentá.",
  });
});
it("error al actualizar contraseña se informa", async () => {
  mocks.update.mockResolvedValue({ error: { message: "bad password" } });
  expect(await authAction("update", { message: "" }, form())).toEqual({
    message: "No se pudo actualizar la contraseña.",
  });
});
it("solicitud de acceso comunica un error del backend", async () => {
  vi.stubEnv("ACCESS_REQUEST_ORG_SLUG", "unidos");
  mocks.rpc.mockResolvedValue({ error: { message: "not found" } });
  await expect(requestAccess(new FormData())).rejects.toThrow(
    "redirect:/pendiente?error=solicitud",
  );
  expect(mocks.rpc).toHaveBeenCalledOnce();
  expect(mocks.rpc).toHaveBeenCalledWith("request_access", {
    p_slug: "unidos",
  });
});
// V2 E13 · S10: the name is asked once, in «Completá tus datos»; the sign-up
// no longer asks for it and the database keeps its «Nueva cuenta» placeholder.
it("signup no pide el nombre visible ni lo envía", async () => {
  const f = form();
  f.set("displayName", "Persona ficticia");
  expect(await authAction("signup", { message: "" }, f)).toMatchObject({
    ok: true,
  });
  const options = mocks.signup.mock.calls[0][0].options;
  expect(options).not.toHaveProperty("data");
});

it("Google desactivado falla cerrado y no llama al proveedor", async () => {
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "false");
  expect(await googleSignIn({ message: "" }, new FormData())).toMatchObject({
    message: expect.stringContaining("habilitado"),
  });
  expect(mocks.oauth).not.toHaveBeenCalled();
});
it("Google usa PKCE con callback fijo y no pide acceso a Drive", async () => {
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "true");
  mocks.oauth.mockResolvedValue({
    data: {
      url: "https://example.supabase.co/auth/v1/authorize?provider=google",
    },
    error: null,
  });
  await expect(googleSignIn({ message: "" }, new FormData())).rejects.toThrow(
    "redirect:https://example.supabase.co/auth/v1/authorize?provider=google",
  );
  expect(mocks.oauth).toHaveBeenCalledWith({
    provider: "google",
    options: {
      redirectTo: "https://chrono.example.invalid/auth/callback",
      skipBrowserRedirect: true,
      queryParams: { prompt: "select_account" },
    },
  });
  expect(mocks.rpc).not.toHaveBeenCalled();
});
it("Google rechaza destinos de autenticación ajenos al proyecto", async () => {
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "true");
  mocks.oauth.mockResolvedValue({
    data: { url: "https://evil.test/auth/v1/authorize?provider=google" },
    error: null,
  });
  expect(await googleSignIn({ message: "" }, new FormData())).toMatchObject({
    message: expect.stringContaining("No se pudo"),
  });
});
it("Google sin APP_URL válida no inicia sesión", async () => {
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "true");
  vi.stubEnv("APP_URL", "http://evil.test");
  expect(await googleSignIn({ message: "" }, new FormData())).toMatchObject({
    message: expect.stringContaining("Avisá a Admin"),
  });
  expect(mocks.oauth).not.toHaveBeenCalled();
});
it("error del proveedor no filtra detalles técnicos", async () => {
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "true");
  mocks.oauth.mockResolvedValue({
    data: { url: null },
    error: { message: "sensitive-provider-detail" },
  });
  expect(await googleSignIn({ message: "" }, new FormData())).toEqual({
    message: "No se pudo iniciar Google. Reintentá o usá tu correo.",
  });
});

it("cancelar Google vuelve al ingreso sin filtrar el error del proveedor", async () => {
  const response = await callback(
    new NextRequest(
      "http://localhost/auth/callback?error=access_denied&error_description=private-detail",
    ),
  );
  expect(response.headers.get("location")).toBe(
    "https://chrono.example.invalid/ingresar?error=google",
  );
  expect(mocks.exchangeCode).not.toHaveBeenCalled();
});

it("correo, recuperación, Google y callbacks conservan /crono", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  vi.stubEnv("APP_URL", "https://chrono.example.invalid/crono");
  await authAction("signup", { message: "" }, form());
  expect(mocks.signup.mock.calls[0][0].options.emailRedirectTo).toBe(
    "https://chrono.example.invalid/crono/auth/confirm",
  );
  await authAction("recover", { message: "" }, form());
  expect(mocks.recover.mock.calls[0][1].redirectTo).toBe(
    "https://chrono.example.invalid/crono/auth/confirm",
  );
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "true");
  mocks.oauth.mockResolvedValue({
    data: {
      url: "https://example.supabase.co/auth/v1/authorize?provider=google",
    },
    error: null,
  });
  await expect(googleSignIn({ message: "" }, new FormData())).rejects.toThrow(
    "redirect:https://example.supabase.co/",
  );
  expect(mocks.oauth.mock.calls[0][0].options.redirectTo).toBe(
    "https://chrono.example.invalid/crono/auth/callback",
  );
  expect(
    (
      await callback(
        new NextRequest("http://localhost/crono/auth/callback?code=fake"),
      )
    ).headers.get("location"),
  ).toBe("https://chrono.example.invalid/crono/inicio");
  expect(
    (
      await confirmEmail(
        new NextRequest(
          "http://localhost/crono/auth/confirm?token_hash=fake-token-1234&type=recovery",
        ),
      )
    ).headers.get("location"),
  ).toBe(
    "https://chrono.example.invalid/crono/confirmar-enlace?token_hash=fake-token-1234&type=recovery",
  );
});

it("auth transitions rotate a separate offline epoch that late snapshot responses cannot restore", async () => {
  const response = await callback(
    new NextRequest("http://localhost/auth/callback?code=fake"),
  );
  expect(response.cookies.get("crono-offline-identity-root")?.value).toBe("");
  expect(
    response.cookies.get("crono-offline-identity-root-auth-epoch")?.value,
  ).toMatch(/^[0-9a-f-]{36}$/);
  await expect(authAction("login", { message: "" }, form())).rejects.toThrow(
    "redirect:/inicio",
  );
  expect(mocks.cookieSet).toHaveBeenCalledWith(
    expect.objectContaining({
      name: "crono-offline-identity-root-auth-epoch",
      maxAge: 604800,
    }),
  );
});

// --- Contraseñas: alta, recuperación y cambio ---------------------------------
const choose = (over: Record<string, string> = {}) => {
  const f = form();
  for (const [k, v] of Object.entries(over)) f.set(k, v);
  return f;
};
it("login no vuelve a aplicar la política: una clave corta de una cuenta vieja llega a Supabase", async () => {
  mocks.login.mockResolvedValue({ error: null });
  await expect(
    authAction(
      "login",
      { message: "" },
      form("ficticio@example.invalid", "corta"),
    ),
  ).rejects.toThrow("redirect:/inicio");
  expect(mocks.login).toHaveBeenCalledWith({
    email: "ficticio@example.invalid",
    password: "corta",
  });
});
it("login sin contraseña no consulta a Supabase", async () => {
  expect(
    await authAction(
      "login",
      { message: "" },
      form("ficticio@example.invalid", ""),
    ),
  ).toMatchObject({ fieldErrors: { password: "Ingresá tu contraseña." } });
  expect(mocks.login).not.toHaveBeenCalled();
});
it.each([
  [
    "corta",
    { password: "corta1", passwordConfirm: "corta1" },
    "password",
    /entre 10 y 128/,
  ],
  [
    "distintas",
    { passwordConfirm: "otra-clave-distinta" },
    "passwordConfirm",
    /iguales/,
  ],
  [
    "común",
    { password: "Password2026!", passwordConfirm: "Password2026!" },
    "password",
    /muy común/,
  ],
  [
    "secuencia",
    { password: "1234567890", passwordConfirm: "1234567890" },
    "password",
    /muy común/,
  ],
  [
    "con el correo",
    {
      password: "ficticio-2026",
      passwordConfirm: "ficticio-2026",
    },
    "password",
    /tu correo/,
  ],
  [
    "que es el nombre de la app",
    { password: "Crono2026!", passwordConfirm: "Crono2026!" },
    "password",
    /muy común/,
  ],
])(
  "alta rechaza una contraseña %s con el motivo junto al campo y sin llamar a Supabase",
  async (_n, over, field, text) => {
    const r = await authAction("signup", { message: "" }, choose(over));
    expect(r.fieldErrors?.[field]).toMatch(text);
    expect(mocks.signup).not.toHaveBeenCalled();
    expect(mocks.pwned).not.toHaveBeenCalled();
  },
);
it("alta acepta una frase larga con espacios, acentos y sin símbolos", async () => {
  const phrase = "el camino más largo hacia la casa de mi abuela";
  expect(
    await authAction(
      "signup",
      { message: "" },
      choose({ password: phrase, passwordConfirm: phrase }),
    ),
  ).toMatchObject({ ok: true });
  expect(mocks.signup).toHaveBeenCalledWith(
    expect.objectContaining({ password: phrase }),
  );
});
it("alta rechaza una contraseña filtrada y no envía el alta", async () => {
  mocks.pwned.mockResolvedValue(1234);
  const r = await authAction("signup", { message: "" }, form());
  expect(r.fieldErrors?.password).toMatch(/filtraciones/);
  expect(mocks.signup).not.toHaveBeenCalled();
});
it("si el chequeo de filtraciones no responde, el alta continúa", async () => {
  mocks.pwned.mockResolvedValue(null);
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  expect(await authAction("signup", { message: "" }, form())).toMatchObject({
    ok: true,
  });
  expect(warn).toHaveBeenCalledWith("auth.pwned_unavailable");
  warn.mockRestore();
});
it("alta con correo inválido marca el campo correo", async () => {
  expect(
    await authAction("signup", { message: "" }, choose({ email: "malo" })),
  ).toMatchObject({
    fieldErrors: { email: "Ingresá un correo válido." },
  });
});
it.each([
  ["weak_password", { reasons: ["pwned"] }, /filtraciones/],
  ["weak_password", { reasons: ["length"] }, /demasiado corta/],
  ["weak_password", { reasons: [] }, /demasiado débil/],
])(
  "alta traduce el error %s de Supabase y lo deja junto a la clave",
  async (code, extra, text) => {
    mocks.signup.mockResolvedValue({
      error: { code, message: "raw detail", ...extra },
    });
    const r = await authAction("signup", { message: "" }, form());
    const shown = r.fieldErrors?.password ?? r.message;
    expect(shown).toMatch(text);
    expect(r.fieldErrors?.password).toMatch(text);
    expect(r.message).toBe("Revisá los campos indicados.");
    expect(JSON.stringify(r)).not.toContain("raw detail");
  },
);
it("alta: un límite de envíos es un mensaje general, no un error de la clave", async () => {
  mocks.signup.mockResolvedValue({
    error: { code: "over_email_send_rate_limit", message: "raw" },
  });
  const r = await authAction("signup", { message: "" }, form());
  expect(r.message).toMatch(/demasiados intentos/);
  expect(r.fieldErrors).toBeUndefined();
});
it("alta no revela que el correo ya existe aunque Supabase lo diga", async () => {
  mocks.signup.mockResolvedValue({
    error: { code: "user_already_exists", message: "exists" },
  });
  // Same answer as a new address: a different one would tell it is taken.
  const taken = await authAction("signup", { message: "" }, form());
  mocks.signup.mockResolvedValue({ error: null });
  expect(taken).toEqual(await authAction("signup", { message: "" }, form()));
  expect(taken.ok).toBe(true);
});
it("cambiar la clave desde el enlace no pide el correo", async () => {
  const f = new FormData();
  f.set("password", "una-frase-bien-larga-y-propia");
  f.set("passwordConfirm", "una-frase-bien-larga-y-propia");
  await expect(authAction("update", { message: "" }, f)).rejects.toThrow(
    "redirect:/inicio",
  );
  expect(mocks.update).toHaveBeenCalledWith({
    password: "una-frase-bien-larga-y-propia",
  });
});
it("cambiar la clave usa el correo de la sesión para rechazar una clave con el correo", async () => {
  const f = new FormData();
  f.set("password", "ficticio-2026");
  f.set("passwordConfirm", "ficticio-2026");
  expect(
    (await authAction("update", { message: "" }, f)).fieldErrors?.password,
  ).toMatch(/tu correo/);
  expect(mocks.update).not.toHaveBeenCalled();
});
it("cambiar la clave rechaza una filtrada y repeticiones distintas", async () => {
  mocks.pwned.mockResolvedValue(9);
  const f = form();
  expect(
    (await authAction("update", { message: "" }, f)).fieldErrors?.password,
  ).toMatch(/filtraciones/);
  mocks.pwned.mockResolvedValue(0);
  expect(
    (
      await authAction(
        "update",
        { message: "" },
        choose({ passwordConfirm: "otra-distinta-1234" }),
      )
    ).fieldErrors?.passwordConfirm,
  ).toMatch(/iguales/);
  expect(mocks.update).not.toHaveBeenCalled();
});
it.each([
  ["same_password", /distinta de la actual/],
  ["weak_password", /demasiado débil/],
  ["otp_expired", /venció/],
])("cambiar la clave traduce el error %s", async (code, text) => {
  mocks.update.mockResolvedValue({ error: { code, message: "raw" } });
  const r = await authAction("update", { message: "" }, form());
  expect(r.fieldErrors?.password ?? r.message).toMatch(text);
  expect(JSON.stringify(r)).not.toContain("raw");
  // The clave problems sit next to the field; an expired link is a plain message.
  if (code === "otp_expired") expect(r.fieldErrors).toBeUndefined();
  else expect(r.fieldErrors?.password).toMatch(text);
});
it("cambiar la clave usa el nombre guardado de la cuenta para rechazar una clave con el nombre", async () => {
  mocks.getUser.mockResolvedValue({
    data: {
      user: {
        id: "u",
        email: "otra@example.invalid",
        user_metadata: { display_name: "Carolina Benitez" },
      },
    },
    error: null,
  });
  const f = new FormData();
  f.set("password", "carolina-2026");
  f.set("passwordConfirm", "carolina-2026");
  expect(
    (await authAction("update", { message: "" }, f)).fieldErrors?.password,
  ).toMatch(/tu nombre/);
  expect(mocks.update).not.toHaveBeenCalled();
});
it("recuperar traduce el límite de envíos sin mostrar el error crudo", async () => {
  mocks.recover.mockResolvedValue({
    error: { code: "over_email_send_rate_limit", message: "raw" },
  });
  const r = await authAction("recover", { message: "" }, form());
  expect(r.message).toMatch(/demasiados intentos/);
  expect(r.message).not.toContain("raw");
});

it("al cambiar la clave se cierran las otras sesiones y se conserva la actual", async () => {
  mocks.signout.mockResolvedValue({ error: null });
  await expect(authAction("update", { message: "" }, form())).rejects.toThrow(
    "redirect:/inicio",
  );
  expect(mocks.update).toHaveBeenCalledTimes(1);
  expect(mocks.signout).toHaveBeenCalledWith({ scope: "others" });
  expect(mocks.update.mock.invocationCallOrder[0]).toBeLessThan(
    mocks.signout.mock.invocationCallOrder[0],
  );
});
it.each([
  ["devuelve un error", () => Promise.resolve({ error: { message: "x" } })],
  ["se cae", () => Promise.reject(new Error("down"))],
])(
  "si cerrar las otras sesiones %s, el cambio de clave igual termina",
  async (_n, impl) => {
    mocks.signout.mockImplementation(impl);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    await expect(authAction("update", { message: "" }, form())).rejects.toThrow(
      "redirect:/inicio",
    );
    expect(warn).toHaveBeenCalledWith("auth.signout_others_failed");
    warn.mockRestore();
  },
);
it("si la clave se rechaza, no se cierra ninguna sesión", async () => {
  mocks.update.mockResolvedValue({
    error: { code: "weak_password", reasons: [] },
  });
  await authAction("update", { message: "" }, form());
  expect(mocks.signout).not.toHaveBeenCalled();
});

it("una cuenta sin fila de perfil queda pendiente, no rompe la página (AUTH-2)", async () => {
  mocks.from.mockImplementation((table: string) => {
    const result =
      table === "memberships"
        ? { data: [{ org_id: "org", status: "approved" }], error: null }
        : { data: null, error: null };
    const q = {
      select: () => q,
      eq: () => q,
      order: async () => result,
      maybeSingle: async () => result,
    };
    return q;
  });
  expect(await accessContext()).toMatchObject({ state: "pending" });
});

// F1-19: sesión vencida y vuelta a donde estaba (comportamiento, no fuente).
it("sesión vencida: requireAccess manda al aviso con la ruta de origen", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-expired"
      ? "1"
      : name === "x-crono-path"
        ? "/calendario?mes=12"
        : null,
  );
  await expect(requireAccess()).rejects.toThrow(
    "redirect:/ingresar?aviso=sesion&volver=%2Fcalendario%3Fmes%3D12",
  );
});
it("quien nunca ingresó va al login sin aviso aunque traiga una ruta", async () => {
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-path" ? "/calendario" : null,
  );
  await expect(requireAccess()).rejects.toThrow(
    "redirect:/ingresar?volver=%2Fcalendario",
  );
});
it.each([
  "//evil.example",
  "/ingresar?x=1",
  "/api/x",
  "https://evil.example",
  "/a\\b",
])(
  "primer ingreso con ruta insegura (%s) va al login sin volver ni aviso",
  async (path) => {
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
    mocks.headerGet.mockImplementation((name: string) =>
      name === "x-crono-path" ? path : null,
    );
    await expect(requireAccess()).rejects.toThrow(/^redirect:\/ingresar$/);
  },
);
it("el ingreso con correo vuelve a la ruta guardada y descarta las inseguras", async () => {
  const back = (volver: string) => {
    const f = form();
    f.set("volver", volver);
    return authAction("login", { message: "" }, f);
  };
  await expect(back("/calendario?mes=12")).rejects.toThrow(
    "redirect:/calendario?mes=12",
  );
  await expect(back("//evil.example")).rejects.toThrow("redirect:/inicio");
  await expect(back("https://evil.example")).rejects.toThrow(
    "redirect:/inicio",
  );
});
it("Google guarda la ruta de vuelta en una cookie corta y, sin ruta, borra una vieja", async () => {
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "true");
  mocks.oauth.mockResolvedValue({
    data: {
      url: "https://example.supabase.co/auth/v1/authorize?provider=google",
    },
    error: null,
  });
  const f = new FormData();
  f.set("volver", "/calendario");
  await expect(googleSignIn({ message: "" }, f)).rejects.toThrow("redirect:");
  expect(mocks.cookieSet).toHaveBeenCalledWith(
    "crono-volver",
    "/calendario",
    expect.objectContaining({ httpOnly: true, maxAge: 600 }),
  );
  mocks.cookieSet.mockClear();
  await expect(googleSignIn({ message: "" }, new FormData())).rejects.toThrow(
    "redirect:",
  );
  expect(mocks.cookieSet).not.toHaveBeenCalledWith(
    "crono-volver",
    expect.anything(),
    expect.anything(),
  );
  expect(mocks.cookieDelete).toHaveBeenCalledWith(
    expect.objectContaining({ name: "crono-volver" }),
  );
});
it("el callback de Google vuelve a la ruta guardada y borra la cookie", async () => {
  mocks.exchangeCode.mockResolvedValue({ error: null });
  const request = new NextRequest("http://localhost/auth/callback?code=fake", {
    headers: { cookie: "crono-volver=%2Fcalendario" },
  });
  const response = await callback(request);
  expect(response.headers.get("location")).toBe(
    "https://chrono.example.invalid/calendario",
  );
  expect(response.cookies.get("crono-volver")?.value).toBe("");
  const unsafe = await callback(
    new NextRequest("http://localhost/auth/callback?code=fake", {
      headers: { cookie: "crono-volver=%2F%2Fevil.example" },
    }),
  );
  expect(unsafe.headers.get("location")).toBe(
    "https://chrono.example.invalid/inicio",
  );
});

it("pedir que revisen mi caso llama a la función sin datos del formulario y avisa que se envió", async () => {
  mocks.rpc.mockResolvedValue({ data: "sent", error: null });
  await expect(requestAccountReview(new FormData())).rejects.toThrow(
    "redirect:/pendiente?revision=enviada",
  );
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("request_account_review");
});
it("pedir que revisen mi caso el mismo día dice que ya estaba pedido", async () => {
  mocks.rpc.mockResolvedValue({ data: "already", error: null });
  await expect(requestAccountReview(new FormData())).rejects.toThrow(
    "redirect:/pendiente?revision=ya",
  );
});
it("pedir que revisen mi caso con la base caída no dice «enviada»", async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  await expect(requestAccountReview(new FormData())).rejects.toThrow(
    "redirect:/pendiente?error=revision",
  );
});
it("pedir que revisen mi caso sin a quién avisar no dice «enviada»", async () => {
  mocks.rpc.mockResolvedValue({ data: "nobody", error: null });
  await expect(requestAccountReview(new FormData())).rejects.toThrow(
    "redirect:/pendiente?error=revision",
  );
});

// Supabase sends no email when the address already has an account (e.g. made
// with Google), so the neutral answer must also say how to get in.
it("sign-up answers neutrally and offers a way in if no email arrives", async () => {
  const f = new FormData();
  f.set("email", "ficticio@example.invalid");
  f.set("password", "una frase larga de prueba");
  f.set("passwordConfirm", "una frase larga de prueba");
  const result = await authAction("signup", { message: "" }, f);
  expect(mocks.signup).toHaveBeenCalled();
  expect(result).toEqual({
    ok: true,
    message:
      "Revisá tu correo para verificar la cuenta. Si no llega, puede que ya tengas una: ingresá con Google o usá «Olvidé mi contraseña». Las cuentas nuevas las aprueba Admin.",
  });
});

// El proxy ya consultó a Auth en el mismo pedido y deja su respuesta en
// x-crono-session; la página no repite el viaje (medición 16/12/2026).
const proxySaid = (value: string | null) =>
  mocks.headerGet.mockImplementation((name: string) =>
    name === "x-crono-session" ? value : null,
  );
it("con la sesión ya validada por el proxy verifica la firma del token y no vuelve a consultar Auth", async () => {
  proxySaid("valid");
  mocks.getClaims.mockResolvedValue({
    data: {
      claims: {
        sub: "test-id",
        email: "ficticio@example.invalid",
        app_metadata: { provider: "email" },
      },
    },
    error: null,
  });
  expect(await accessContext()).toMatchObject({
    state: "approved",
    orgId: "org-a",
    user: { id: "test-id", email: "ficticio@example.invalid" },
  });
  expect(mocks.getClaims).toHaveBeenCalledOnce();
  expect(mocks.getUser).not.toHaveBeenCalled();
});
it("si el proxy dijo que no hay sesión, es anónima aunque traiga un token firmado (sesión cerrada en otro lado)", async () => {
  proxySaid("none");
  mocks.getClaims.mockResolvedValue({
    data: { claims: { sub: "test-id" } },
    error: null,
  });
  expect(await accessContext()).toEqual({ state: "anonymous" });
  expect(mocks.getClaims).not.toHaveBeenCalled();
  expect(mocks.getUser).not.toHaveBeenCalled();
});
it("un token con firma inválida no entra aunque el proxy haya dicho que la sesión vale", async () => {
  proxySaid("valid");
  mocks.getClaims.mockResolvedValue({
    data: null,
    error: { name: "AuthInvalidJwtError", status: 400 },
  });
  expect(await accessContext()).toEqual({ state: "anonymous" });
});
it("si Auth no responde al verificar el token, falla cerrado como antes", async () => {
  proxySaid("valid");
  mocks.getClaims.mockResolvedValue({
    data: null,
    error: { name: "AuthRetryableFetchError", status: 0 },
  });
  await expect(accessContext()).rejects.toThrow(
    "No se pudo verificar la sesión.",
  );
});
it.each([null, "otra-cosa"])(
  "sin un dato válido del proxy (%s) hace la consulta completa de siempre",
  async (value) => {
    proxySaid(value);
    expect(await accessContext()).toMatchObject({ state: "approved" });
    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(mocks.getClaims).not.toHaveBeenCalled();
  },
);
