import { it, expect } from "vitest";
import { credentials, safeRedirect } from "@/lib/auth-validation";
import { supabaseConfig } from "@/lib/env";
import { vi, afterEach } from "vitest";
afterEach(() => vi.unstubAllEnvs());
it("validación email/clave", () => {
  expect(
    credentials.safeParse({ email: "bad", password: "short" }).success,
  ).toBe(false);
});
it("redirect nunca sale del sitio", () => {
  expect(safeRedirect("//evil.test")).toBe("/inicio");
  expect(safeRedirect("https://evil.test")).toBe("/inicio");
  expect(safeRedirect(null)).toBe("/inicio");
  expect(safeRedirect("/inicio")).toBe("/inicio");
  expect(safeRedirect("/\\evil")).toBe("/inicio");
});
it("sin variables no inventa backend", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
  expect(supabaseConfig()).toBeNull();
});
it("URL valida y clave presente", () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://demo.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "demo");
  expect(supabaseConfig()).toEqual({
    url: "https://demo.supabase.co",
    key: "demo",
  });
});
it.each(["bad", "ftp://bad"])("rechaza URL %s", (url) => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "demo");
  expect(supabaseConfig()).toBeNull();
});
