import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));
import { createServerClient } from "@supabase/ssr";
import { config, proxy } from "@/proxy";
import { offlineIdentityCookie } from "@/lib/offline/identity";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("canonicaliza solo /crono, conserva query y no consulta Auth antes del redirect", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  const response = await proxy(
    new NextRequest("https://example.invalid/crono?x=1"),
  );
  expect(response.status).toBe(308);
  expect(response.headers.get("location")).toBe(
    "https://example.invalid/crono/?x=1",
  );
  expect(createServerClient).not.toHaveBeenCalled();
});
it("en raíz no introduce un redirect ni hace público el cache de documentos", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  const response = await proxy(new NextRequest("http://localhost/ingresar"));
  expect(response.status).toBe(200);
  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("cache-control")).toContain("private, no-store");
});
const authError = (error: { name: string; status: number } | null) =>
  vi.mocked(createServerClient).mockReturnValue({
    auth: { getUser: async () => ({ data: { user: null }, error }) },
  } as never);
const authRequest = (path = "/inicio") => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  return proxy(new NextRequest(`http://localhost${path}`));
};
it.each([
  ["red (status 0)", { name: "AuthRetryableFetchError", status: 0 }],
  ["límite de tasa (429)", { name: "AuthApiError", status: 429 }],
  ["caída de Auth (503)", { name: "AuthApiError", status: 503 }],
])("Auth no disponible por %s responde 503 sin caché", async (_, error) => {
  authError(error);
  const response = await authRequest();
  expect(response.status).toBe(503);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
});
it("una sesión inválida (400) sigue su camino: la página decide redirigir al login", async () => {
  authError({ name: "AuthApiError", status: 400 });
  const response = await authRequest();
  expect(response.status).toBe(200);
});
it.each(["/ingresar", "/recuperar", "/registro", "/confirmar-enlace"])(
  "con Auth caído la ruta pública %s no se bloquea con un 503 de texto plano (AUTH-5)",
  async (path) => {
    authError({ name: "AuthApiError", status: 503 });
    const response = await authRequest(path);
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
  },
);

// The matcher is a path-to-regexp pattern whose one group is a negative
// lookahead: a path the proxy must skip fails the match.
const proxyRuns = (path: string) =>
  new RegExp(`^${config.matcher[0]}$`).test(path);
it("el proxy omite exactamente /api/latido y no otras rutas con ese prefijo", () => {
  expect(proxyRuns("/api/latido")).toBe(false);
  expect(proxyRuns("/api/latido-admin")).toBe(true);
  expect(proxyRuns("/api/latidos")).toBe(true);
  expect(proxyRuns("/api/otra")).toBe(true);
  expect(proxyRuns("/inicio")).toBe(true);
});

// Google vuelve acá antes de que haya sesión: el proxy corre y deja pasar el
// pedido entero, sin mandarlo al ingreso.
it.each(["", "/crono"])(
  "sin sesión se llega al regreso de Google (base «%s»)",
  async (base) => {
    authError({ name: "AuthSessionMissingError", status: 400 });
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", base);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
    const response = await proxy(
      new NextRequest(
        `https://example.invalid${base}/auth/google?state=s1&code=c1`,
        {
          headers: { cookie: "crono-google=s1.n1.v1" },
          nextConfig: { basePath: base },
        },
      ),
    );
    expect(proxyRuns("/auth/google")).toBe(true);
    expect(response.status).toBe(200);
    expect(response.headers.get("location")).toBeNull();
    expect(response.headers.get("x-middleware-next")).toBe("1");
    expect(forwarded(response, "x-crono-path")).toBe(
      "/auth/google?state=s1&code=c1",
    );
    expect(forwarded(response, "cookie")).toContain("crono-google=s1.n1.v1");
  },
);

// F1-19: el proxy avisa a las páginas que la sesión venció (había cookie de
// sesión y Auth ya no reconoce a la persona) y de qué ruta venía. Las
// cabeceras las pone solo el proxy: las que traiga el navegador se descartan.
const forwarded = (response: Response, name: string) =>
  response.headers.get(`x-middleware-request-${name}`);
const withCookie = (path: string, headers: Record<string, string>) => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  return proxy(new NextRequest(`http://localhost${path}`, { headers }));
};
it("sesión vencida: con cookie de sesión y sin usuario, pasa la marca y la ruta", async () => {
  authError(null);
  const response = await withCookie("/cronograma/abc?tab=2", {
    cookie: "sb-proj-auth-token=base64-xyz",
  });
  expect(response.status).toBe(200);
  expect(forwarded(response, "x-crono-expired")).toBe("1");
  expect(forwarded(response, "x-crono-path")).toBe("/cronograma/abc?tab=2");
});
it("sin cookie de sesión (nunca ingresó) no hay marca de vencida", async () => {
  authError(null);
  const response = await withCookie("/inicio", {});
  expect(forwarded(response, "x-crono-expired")).toBeNull();
});
it("una marca enviada por el navegador no llega a la página", async () => {
  authError(null);
  const response = await withCookie("/inicio", {
    "x-crono-expired": "1",
    "x-crono-path": "//evil.example",
  });
  expect(forwarded(response, "x-crono-expired")).toBeNull();
  expect(forwarded(response, "x-crono-path")).toBe("/inicio");
});
it("con sesión vigente no hay marca de vencida", async () => {
  vi.mocked(createServerClient).mockReturnValue({
    auth: {
      getUser: async () => ({ data: { user: { id: "u1" } }, error: null }),
    },
  } as never);
  const response = await withCookie("/cronograma", {
    cookie: "sb-proj-auth-token=base64-xyz",
  });
  expect(forwarded(response, "x-crono-expired")).toBeNull();
});

// x-crono-session: lo que el proxy averiguó con getUser() para que la página
// no repita la consulta. Nunca se toma del navegador.
const sessionPassed = (response: Response) =>
  response.headers.get("x-middleware-request-x-crono-session");
const authUser = (user: { id: string } | null) =>
  vi.mocked(createServerClient).mockReturnValue({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
  } as never);
const forged = (path = "/inicio") => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  return proxy(
    new NextRequest(`http://localhost${path}`, {
      headers: { "x-crono-session": "valid" },
    }),
  );
};
it("le pasa a la página que la sesión vale cuando Auth la confirmó", async () => {
  authUser({ id: "test-id" });
  expect(sessionPassed(await authRequest())).toBe("valid");
});
it("sin usuario le pasa «none», aunque el navegador haya mandado «valid»", async () => {
  authUser(null);
  expect(sessionPassed(await forged())).toBe("none");
});
it("si Auth no respondió no afirma nada: borra lo que mandó el navegador y la página pregunta", async () => {
  authError({ name: "AuthApiError", status: 503 });
  const response = await forged("/ingresar");
  expect(response.status).toBe(200);
  expect(sessionPassed(response)).toBeNull();
});
it("sin Supabase configurado tampoco deja pasar la cabecera del navegador", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  const response = await proxy(
    new NextRequest("http://localhost/inicio", {
      headers: { "x-crono-session": "valid" },
    }),
  );
  expect(sessionPassed(response)).toBeNull();
});

// Inicio asks Auth itself while it reads: the proxy only renews the token.
const signedCookie = { cookie: "sb-proj-auth-token=base64-xyz" };
const tokenFor = (claims: object) =>
  `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
const held = (
  token: string | null,
  error: { name: string; status: number } | null = null,
) => {
  const getUser = vi.fn(async () => ({
    data: { user: { id: "u1" } },
    error: null,
  }));
  vi.mocked(createServerClient).mockReturnValue({
    auth: {
      getUser,
      getSession: async () => ({
        data: { session: token ? { access_token: token } : null },
        error,
      }),
    },
  } as never);
  return getUser;
};
it("Inicio sale sin esperar a Auth y sin afirmar que la sesión vale", async () => {
  const getUser = held(tokenFor({ sub: "u1" }));
  const response = await withCookie("/inicio?pendientes=1", signedCookie);
  expect(sessionPassed(response)).toBe("unchecked");
  expect(forwarded(response, "x-crono-expired")).toBeNull();
  expect(getUser).not.toHaveBeenCalled();
});
it.each([
  "/inicio/",
  "/inicio/otra",
  "/iniciox",
  "/cronograma",
  "/api/bandeja",
])("%s sigue consultando a Auth antes de seguir", async (path) => {
  const getUser = held(tokenFor({ sub: "u1" }));
  expect(sessionPassed(await withCookie(path, signedCookie))).toBe("valid");
  expect(getUser).toHaveBeenCalledOnce();
});
it("una acción enviada a Inicio también consulta a Auth primero", async () => {
  const getUser = held(tokenFor({ sub: "u1" }));
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  const response = await proxy(
    new NextRequest("http://localhost/inicio", {
      method: "POST",
      headers: signedCookie,
    }),
  );
  expect(sessionPassed(response)).toBe("valid");
  expect(getUser).toHaveBeenCalledOnce();
});
it("Inicio con la sesión ya vencida y sin renovar: «none» y la marca de vencida", async () => {
  held(null, { name: "AuthApiError", status: 400 });
  const response = await withCookie("/inicio", signedCookie);
  expect(sessionPassed(response)).toBe("none");
  expect(forwarded(response, "x-crono-expired")).toBe("1");
});
it("Inicio con Auth caído al renovar responde 503, como antes", async () => {
  held(null, { name: "AuthRetryableFetchError", status: 0 });
  expect((await withCookie("/inicio", signedCookie)).status).toBe(503);
});
it.each(["no-es-un-token", "a.b.c", tokenFor({}), tokenFor({ sub: 7 })])(
  "Inicio con un token que no nombra a nadie (%s) es «none»",
  async (token) => {
    held(token);
    expect(sessionPassed(await withCookie("/inicio", signedCookie))).toBe(
      "none",
    );
  },
);
it("Inicio borra la copia sin conexión de otra cuenta", async () => {
  held(tokenFor({ sub: "u1" }));
  const marker = offlineIdentityCookie().name;
  const cleared = async (owner: string) =>
    (
      await withCookie("/inicio", {
        cookie: `${signedCookie.cookie}; ${marker}=${owner}:x`,
      })
    ).headers
      .getSetCookie()
      .some((cookie) => cookie.startsWith(`${marker}=;`));
  expect(await cleared("u1")).toBe(false);
  expect(await cleared("u2")).toBe(true);
});

// 27/12/2026 (propietario): sin cuenta no se ve ninguna lista de reuniones. La
// portada no muestra nada propio: sin sesión es el ingreso y con sesión, Inicio.
describe("la portada", () => {
  const to = (response: Response) =>
    new URL(response.headers.get("location")!).pathname +
    new URL(response.headers.get("location")!).search;
  it.each(["/", "/?ir=inicio"])(
    "sin cuenta, %s va al ingreso",
    async (path) => {
      authError(null);
      const response = await authRequest(path);
      expect(response.status).toBe(307);
      expect(to(response)).toBe("/ingresar");
      expect(response.headers.get("cache-control")).toContain("no-store");
    },
  );
  it("con sesión va a Inicio", async () => {
    authUser({ id: "u1" });
    expect(to(await authRequest("/"))).toBe("/inicio");
  });
  it("con la sesión vencida lo dice", async () => {
    authError(null);
    const response = await withCookie("/", {
      cookie: "sb-proj-auth-token=base64-xyz",
    });
    expect(to(response)).toBe("/ingresar?aviso=sesion");
  });
  it("con Auth caído o sin configurar va al ingreso, no a un 503", async () => {
    authError({ name: "AuthApiError", status: 503 });
    expect(to(await authRequest("/"))).toBe("/ingresar");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    expect(to(await proxy(new NextRequest("http://localhost/")))).toBe(
      "/ingresar",
    );
  });
  it("bajo /crono conserva el prefijo", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
    const response = await proxy(
      new NextRequest("http://localhost/crono/", {
        nextConfig: { basePath: "/crono" },
      }),
    );
    expect(to(response)).toBe("/crono/ingresar");
  });
});
