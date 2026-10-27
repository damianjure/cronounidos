import { afterEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
vi.mock("@supabase/ssr", () => ({ createServerClient: vi.fn() }));
import { createServerClient } from "@supabase/ssr";
import { proxy } from "@/proxy";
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
  const response = await proxy(new NextRequest("http://localhost/"));
  expect(response.status).toBe(200);
  expect(response.headers.get("location")).toBeNull();
  expect(response.headers.get("cache-control")).toContain("private, no-store");
});
const authError = (error: { name: string; status: number } | null) =>
  vi.mocked(createServerClient).mockReturnValue({
    auth: { getUser: async () => ({ data: { user: null }, error }) },
  } as never);
const authRequest = () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  return proxy(new NextRequest("http://localhost/inicio"));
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
