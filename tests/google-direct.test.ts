import { createHash } from "node:crypto";
import { beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  cookieSet: vi.fn(),
  cookieDelete: vi.fn(),
  oauth: vi.fn(),
  idToken: vi.fn(),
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
vi.mock("@/lib/supabase/server", () => ({
  serverClient: async () => ({
    auth: { signInWithOAuth: mocks.oauth, signInWithIdToken: mocks.idToken },
  }),
}));
import { NextRequest } from "next/server";
import { googleSignIn } from "@/app/auth/actions";
import { GET } from "@/app/auth/google/route";

const TRIP = "crono-google";
const ID = "cliente-de-prueba.apps.googleusercontent.com";
const SECRET = "clave-de-prueba";
const RETURN_URL = "https://chrono.example.invalid/crono/auth/google";
const sha256 = (value: string, encoding: "hex" | "base64url") =>
  createHash("sha256").update(value).digest(encoding);

beforeEach(() => {
  vi.clearAllMocks();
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
