import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  cookieSet: vi.fn(),
  cookieDelete: vi.fn(),
  oauth: vi.fn(),
  idToken: vi.fn(),
  server: vi.fn(),
  fetch: vi.fn(),
  redirect: vi.fn((path: string) => {
    throw new Error(`redirect:${path}`);
  }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => ({ get: () => null }),
  cookies: async () => ({
    set: mocks.cookieSet,
    get: () => undefined,
    delete: mocks.cookieDelete,
  }),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: mocks.server }));
import { NextRequest } from "next/server";
import { googleSignIn } from "@/app/auth/actions";
import { GET } from "@/app/auth/google/route";

const TRIP = "crono-google";
const ID = "cliente-de-prueba.apps.googleusercontent.com";
const SECRET = "clave-de-prueba";
const RETURN_URL = "https://chrono.example.invalid/crono/auth/google";
const sha256 = (value: string, encoding: "hex" | "base64url") =>
  createHash("sha256").update(value).digest(encoding);

const logged = vi.fn();
beforeEach(() => {
  vi.clearAllMocks();
  for (const level of ["info", "warn", "error"] as const)
    vi.spyOn(console, level).mockImplementation((line) => logged(line));
  mocks.server.mockResolvedValue({
    auth: { signInWithOAuth: mocks.oauth, signInWithIdToken: mocks.idToken },
  });
  vi.stubGlobal("fetch", mocks.fetch);
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  vi.stubEnv("APP_URL", "https://chrono.example.invalid/crono");
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "true");
  vi.stubEnv("GOOGLE_CLIENT_ID", ID);
  vi.stubEnv("GOOGLE_CLIENT_SECRET", SECRET);
  mocks.oauth.mockResolvedValue({
    data: {
      url: "https://example.supabase.co/auth/v1/authorize?provider=google",
    },
    error: null,
  });
  mocks.idToken.mockResolvedValue({ error: null });
  mocks.fetch.mockResolvedValue(
    Response.json({ id_token: "id-de-google", access_token: "acceso" }),
  );
});

afterEach(() => {
  vi.mocked(console.info).mockRestore();
  vi.mocked(console.warn).mockRestore();
  vi.mocked(console.error).mockRestore();
});

/** Presses «Continuar con Google» and returns where it goes and what it kept. */
async function start(volver?: string) {
  const form = new FormData();
  if (volver) form.set("volver", volver);
  await expect(googleSignIn({ message: "" }, form)).rejects.toThrow(
    "redirect:",
  );
  const url = new URL(mocks.redirect.mock.calls.at(-1)![0]);
  const cookie = mocks.cookieSet.mock.calls.find(([name]) => name === TRIP);
  return { url, cookie };
}
function comeBack(query: string, cookies: Record<string, string>) {
  return GET(
    new NextRequest(
      `https://chrono.example.invalid/crono/auth/google?${query}`,
      {
        headers: {
          cookie: Object.entries(cookies)
            .map(([name, value]) => `${name}=${encodeURIComponent(value)}`)
            .join("; "),
        },
      },
    ),
  );
}
const cleared = (response: Awaited<ReturnType<typeof GET>>) =>
  response.cookies.get(TRIP)?.value === "";

it("con la clave propia, Google vuelve a la dirección de la app y no a Supabase", async () => {
  const { url, cookie } = await start();
  expect(url.origin + url.pathname).toBe(
    "https://accounts.google.com/o/oauth2/v2/auth",
  );
  expect(url.href).not.toContain("supabase");
  expect(url.href).not.toContain(SECRET);
  expect(url.searchParams.get("redirect_uri")).toBe(RETURN_URL);
  expect(url.searchParams.get("client_id")).toBe(ID);
  expect(url.searchParams.get("response_type")).toBe("code");
  expect(url.searchParams.get("scope")).toBe("openid email profile");
  expect(url.searchParams.get("prompt")).toBe("select_account");
  expect(mocks.oauth).not.toHaveBeenCalled();
  expect(cookie?.[2]).toMatchObject({
    httpOnly: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/crono",
  });
});
it("Google recibe solo las huellas del nonce y del verificador, distintas cada vez", async () => {
  const first = await start();
  const [state, nonce, verifier] = first.cookie![1].split(".");
  expect(first.url.searchParams.get("state")).toBe(state);
  expect(first.url.searchParams.get("nonce")).toBe(sha256(nonce, "hex"));
  expect(first.url.searchParams.get("code_challenge")).toBe(
    sha256(verifier, "base64url"),
  );
  expect(first.url.searchParams.get("code_challenge_method")).toBe("S256");
  expect(new Set([state, nonce, verifier]).size).toBe(3);
  expect(verifier.length).toBeGreaterThanOrEqual(43);
  mocks.cookieSet.mockClear();
  expect((await start()).cookie![1]).not.toBe(first.cookie![1]);
});
it.each([
  ["sin clave", "GOOGLE_CLIENT_SECRET"],
  ["sin identificador", "GOOGLE_CLIENT_ID"],
])("%s sigue el camino de siempre por Supabase", async (_name, missing) => {
  vi.stubEnv(missing, "");
  const { url, cookie } = await start();
  expect(url.origin).toBe("https://example.supabase.co");
  expect(cookie).toBeUndefined();
});
it("en producción la cookie del viaje es Secure", async () => {
  vi.stubEnv("NODE_ENV", "production");
  expect((await start()).cookie?.[2]).toMatchObject({ secure: true });
});
it("guarda la ruta de vuelta igual que el camino de siempre", async () => {
  await start("/calendario");
  expect(mocks.cookieSet).toHaveBeenCalledWith(
    "crono-volver",
    "/calendario",
    expect.objectContaining({ httpOnly: true, maxAge: 600, path: "/crono" }),
  );
});

it("al volver cambia el código por la identidad y abre la sesión", async () => {
  const response = await comeBack("state=s1&code=codigo", {
    [TRIP]: "s1.n1.v1",
    "crono-volver": "/calendario",
  });
  const [url, request] = mocks.fetch.mock.calls[0];
  expect(url).toBe("https://oauth2.googleapis.com/token");
  expect(request).toMatchObject({ method: "POST", redirect: "error" });
  expect(Object.fromEntries(request.body)).toEqual({
    grant_type: "authorization_code",
    code: "codigo",
    code_verifier: "v1",
    client_id: ID,
    client_secret: SECRET,
    redirect_uri: RETURN_URL,
  });
  expect(mocks.idToken).toHaveBeenCalledWith({
    provider: "google",
    token: "id-de-google",
    access_token: "acceso",
    nonce: "n1",
  });
  expect(response.headers.get("location")).toBe(
    "https://chrono.example.invalid/crono/calendario",
  );
  expect(cleared(response)).toBe(true);
  expect(response.headers.getSetCookie().join("\n")).toMatch(
    /crono-google=;[^\n]*Path=\/crono/,
  );
  expect(response.cookies.get("crono-volver")?.value).toBe("");
  expect(
    response.cookies.getAll().some((c) => c.name.endsWith("-auth-epoch")),
  ).toBe(true);
});
it.each([
  ["un estado ajeno", "state=otro&code=codigo", { [TRIP]: "s1.n1.v1" }],
  ["un regreso sin estado", "code=codigo", { [TRIP]: "s1.n1.v1" }],
  ["un regreso que nadie empezó", "state=s1&code=codigo", {}],
  ["una cookie incompleta", "state=s1&code=codigo", { [TRIP]: "s1" }],
  ["un estado vacío", "state=&code=codigo", { [TRIP]: ".n1.v1" }],
  ["un regreso sin código", "state=s1", { [TRIP]: "s1.n1.v1" }],
  [
    "un error que trae código",
    "state=s1&code=codigo&error=x",
    { [TRIP]: "s1.n1.v1" },
  ],
  [
    "una cancelación",
    "state=s1&error=access_denied&error_description=private-detail",
    { [TRIP]: "s1.n1.v1" },
  ],
])("rechaza %s sin hablar con Google ni abrir sesión", async (_n, q, jar) => {
  const response = await comeBack(q, jar as Record<string, string>);
  expect(response.headers.get("location")).toBe(
    "https://chrono.example.invalid/crono/ingresar?error=google",
  );
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.idToken).not.toHaveBeenCalled();
  expect(cleared(response)).toBe(true);
});
it.each([
  ["Google rechaza el código", () => Response.json({}, { status: 400 })],
  [
    "Google falla pero manda datos",
    () => Response.json({ id_token: "a", access_token: "b" }, { status: 400 }),
  ],
  ["Google no manda el acceso", () => Response.json({ id_token: "a" })],
  ["Google no manda la identidad", () => Response.json({ access_token: "a" })],
  ["Google responde algo ilegible", () => new Response("<html>")],
])("si %s vuelve al ingreso", async (_name, answer) => {
  mocks.fetch.mockResolvedValue(answer());
  const response = await comeBack("state=s1&code=codigo", {
    [TRIP]: "s1.n1.v1",
  });
  expect(response.headers.get("location")).toMatch(/\?error=google$/);
  expect(mocks.idToken).not.toHaveBeenCalled();
});
it("si Google no responde o Supabase no acepta la identidad vuelve al ingreso", async () => {
  mocks.fetch.mockRejectedValueOnce(new Error("private-detail"));
  const trip = { [TRIP]: "s1.n1.v1" };
  const query = "state=s1&code=codigo";
  expect((await comeBack(query, trip)).headers.get("location")).toMatch(
    /\/crono\/ingresar\?error=google$/,
  );
  mocks.idToken.mockResolvedValue({ error: { message: "private-detail" } });
  expect((await comeBack(query, trip)).headers.get("location")).toMatch(
    /\/crono\/ingresar\?error=google$/,
  );
});
it("con Google apagado, o sin clave, el regreso no abre sesión", async () => {
  const trip = { [TRIP]: "s1.n1.v1" };
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "false");
  await comeBack("state=s1&code=codigo", trip);
  vi.stubEnv("GOOGLE_AUTH_ENABLED", "true");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  await comeBack("state=s1&code=codigo", trip);
  expect(mocks.fetch).not.toHaveBeenCalled();
  expect(mocks.idToken).not.toHaveBeenCalled();
});

const TRIP_JAR = {
  [TRIP]: "estado-privado.nonce-privado.verificador-privado",
};
const BACK = "state=estado-privado&code=codigo-privado";
const PRIVATE = /privad|persona@|id-de-google|"acceso"|clave-de-prueba/i;
/** The one line the failure left on the server, already parsed. */
async function reasonOf(query = BACK, jar: Record<string, string> = TRIP_JAR) {
  const response = await comeBack(query, jar);
  expect(response.headers.get("location")).toBe(
    "https://chrono.example.invalid/crono/ingresar?error=google",
  );
  expect(cleared(response)).toBe(true);
  expect(logged).toHaveBeenCalledTimes(1);
  expect(logged.mock.calls[0][0]).not.toMatch(PRIVATE);
  return JSON.parse(logged.mock.calls[0][0]);
}

it("un ingreso que sale bien no deja ningún motivo anotado", async () => {
  await comeBack(BACK, TRIP_JAR);
  expect(logged).not.toHaveBeenCalled();
});
it("anota por qué Google rechazó el cambio, sin su explicación", async () => {
  mocks.fetch.mockResolvedValue(
    Response.json(
      {
        error: "invalid_client",
        error_description: "clave-de-prueba de persona@example.com",
      },
      { status: 401 },
    ),
  );
  expect(await reasonOf()).toEqual({
    level: "warn",
    event: "google_signin_failed",
    stage: "google_exchange",
    status: 401,
    code: "invalid_client",
  });
});
it("un código que no parece un código no se copia", async () => {
  mocks.fetch.mockResolvedValue(
    Response.json({ error: "Codigo-Privado persona" }, { status: 400 }),
  );
  expect(await reasonOf()).toMatchObject({ status: 400, code: "other" });
});
it("si Google responde un error ilegible queda igual el estado HTTP", async () => {
  mocks.fetch.mockResolvedValue(new Response("<html>", { status: 502 }));
  expect(await reasonOf()).toMatchObject({
    stage: "google_exchange",
    status: 502,
  });
});
it.each([
  [
    "no contesta",
    () => Promise.reject(new DOMException("privado", "TimeoutError")),
    { name: "TimeoutError" },
  ],
  [
    "no manda la identidad",
    async () => Response.json({ access_token: "acceso" }),
    { status: 200, code: "missing_token" },
  ],
])("anota que Google %s", async (_name, answer, expected) => {
  mocks.fetch.mockImplementation(answer);
  expect(await reasonOf()).toMatchObject({
    event: "google_signin_failed",
    stage: "google_exchange",
    ...expected,
  });
});
it("anota el código y el estado que devuelve Supabase, sin su mensaje", async () => {
  mocks.idToken.mockResolvedValue({
    error: {
      name: "AuthApiError",
      status: 422,
      code: "signup_disabled",
      message: "persona@example.com privado",
    },
  });
  expect(await reasonOf()).toEqual({
    level: "warn",
    event: "google_signin_failed",
    stage: "supabase_session",
    status: 422,
    code: "signup_disabled",
    name: "AuthApiError",
  });
});
// Auth answers the first two without a code, only with a sentence.
it.each([
  [
    "la clave no está autorizada en Supabase",
    "Unacceptable audience in id_token: [privado.apps.googleusercontent.com]",
    "unacceptable_audience",
  ],
  ["el nonce no coincide", "Nonces mismatch", "nonce_mismatch"],
  ["pasa otra cosa sin código", "privado persona@example.com", undefined],
])("reconoce que %s", async (_name, message, code) => {
  mocks.idToken.mockResolvedValue({
    error: { name: "AuthApiError", status: 400, message },
  });
  const reason = await reasonOf();
  expect(reason).toMatchObject({ stage: "supabase_session", status: 400 });
  expect(reason.code).toBe(code);
});
it.each([
  ["abrir el cliente", mocks.server],
  ["abrir la sesión", mocks.idToken],
])("si Supabase se cae al %s vuelve al ingreso", async (_name, broken) => {
  broken.mockRejectedValue(new TypeError("privado persona@example.com"));
  expect(await reasonOf()).toEqual({
    level: "warn",
    event: "google_signin_failed",
    stage: "supabase_session",
    name: "TypeError",
  });
});
it("cancelar se anota aparte y no como una falla", async () => {
  expect(
    await reasonOf(
      "state=estado-privado&error=access_denied&error_description=privado",
    ),
  ).toEqual({
    level: "info",
    event: "google_signin_cancelled",
    stage: "google_return",
    code: "access_denied",
  });
});
it.each([
  ["server_error", "state=estado-privado&error=server_error", TRIP_JAR],
  ["missing_trip", BACK, {}],
  ["state_mismatch", "state=otro-privado&code=codigo-privado", TRIP_JAR],
  // Someone else's link must not be able to pass for a cancellation.
  ["state_mismatch", "state=otro-privado&error=access_denied", TRIP_JAR],
  ["missing_code", "state=estado-privado", TRIP_JAR],
])("anota el regreso fallido: %s", async (code, query, jar) => {
  expect(await reasonOf(query, jar as Record<string, string>)).toEqual({
    level: "warn",
    event: "google_signin_failed",
    stage: "google_return",
    code,
  });
});
it("anota que falta la clave propia", async () => {
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  expect(await reasonOf()).toMatchObject({
    event: "google_signin_failed",
    stage: "google_return",
    code: "not_configured",
  });
});
