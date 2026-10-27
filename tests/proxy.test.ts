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
it("un fallo de red hacia Auth responde 503 y no deja salir sin renovar", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "test-publishable");
  vi.mocked(createServerClient).mockReturnValue({
    auth: {
      getUser: async () => ({
        data: { user: null },
        error: { name: "AuthRetryableFetchError", status: 0 },
      }),
    },
  } as never);
  const response = await proxy(new NextRequest("http://localhost/inicio"));
  expect(response.status).toBe(503);
});
