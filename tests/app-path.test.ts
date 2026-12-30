import { afterEach, expect, it, vi } from "vitest";
import {
  appPath,
  appBaseUrl,
  appRedirectUrl,
  ownsAppCache,
} from "@/lib/app-path";
import { resourceHref } from "@/lib/agenda/model";
import manifest from "@/app/manifest";
afterEach(() => vi.unstubAllEnvs());
it("conserva el despliegue raíz por defecto", () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  expect(appPath("/inicio?x=1")).toBe("/inicio?x=1");
  expect(appBaseUrl("https://example.invalid/")).toBe(
    "https://example.invalid",
  );
});
it("prefija rutas nativas y exige configuración canónica", () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  expect(appPath("/")).toBe("/crono/");
  expect(resourceHref("00000000-0000-4000-8000-000000000001", null, true)).toBe(
    "/crono/recursos/00000000-0000-4000-8000-000000000001",
  );
  expect(appPath("/recursos/id?x=1")).toBe("/crono/recursos/id?x=1");
  expect(appBaseUrl("https://example.invalid/crono/")).toBe(
    "https://example.invalid/crono",
  );
  expect(appBaseUrl("https://example.invalid")).toBeNull();
  expect(
    appRedirectUrl(
      "/inicio",
      "https://example.invalid/crono",
      "http://localhost/crono/auth/callback",
    ).href,
  ).toBe("https://example.invalid/crono/inicio");
  expect(manifest()).toMatchObject({
    id: "/crono/",
    start_url: "/crono/?ir=inicio",
    scope: "/crono/",
  });
  expect(
    manifest().icons?.every((i) => i.src.startsWith("/crono/icons/")),
  ).toBe(true);
});
it.each([
  "https://user:pass@example.invalid/crono",
  "https://example.invalid/crono?token=x",
  "https://example.invalid/crono#x",
  "http://example.invalid/crono",
  "https://example.invalid/otra",
  "https://example.invalid/crono//",
])("rechaza APP_URL ambigua o insegura: %s", (value) => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  expect(appBaseUrl(value)).toBeNull();
});
it("sin APP_URL conserva el prefijo en callback y no copia query/hash", () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  expect(
    appRedirectUrl(
      "/ingresar?error=enlace",
      undefined,
      "http://127.0.0.1:3000/crono/auth/confirm?token_hash=private",
    ).href,
  ).toBe("http://127.0.0.1:3000/crono/ingresar?error=enlace");
});
it("solo elimina cachés propias del alcance actual", () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  expect(ownsAppCache("chrono-public-shell:crono:v3")).toBe(true);
  expect(ownsAppCache("chrono-public-shell:root:v3")).toBe(false);
  expect(ownsAppCache("chrono-public-shell-v2")).toBe(false);
  expect(ownsAppCache("otra-app")).toBe(false);
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  expect(ownsAppCache("chrono-public-shell-v2")).toBe(true);
  expect(ownsAppCache("otra-app")).toBe(false);
});
it.each(["https://evil.invalid", "//evil.invalid", "/\\evil.invalid"])(
  "no convierte destinos externos en rutas: %s",
  (value) => {
    expect(() => appPath(value)).toThrow("application-relative");
  },
);
it("URL inválida o vacía no habilita enlaces de Auth", () => {
  expect(appBaseUrl(undefined)).toBeNull();
  expect(appBaseUrl("not-a-url")).toBeNull();
});
it("configuración de build admite solo raíz o /crono", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  vi.resetModules();
  const { default: config } = await import("../next.config");
  expect(config.basePath).toBe("/crono");
  expect(config.skipTrailingSlashRedirect).toBe(true);
  const headers = await config.headers!();
  expect(
    headers.find((rule) => rule.source === "/sw.js")?.headers,
  ).toContainEqual({ key: "Service-Worker-Allowed", value: "/crono/" });
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/otra");
  vi.resetModules();
  await expect(import("../next.config")).rejects.toThrow(
    "NEXT_PUBLIC_BASE_PATH",
  );
});

it("raíz libre redirige a la app solo en build prefijado y con URL canónica", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  vi.stubEnv("APP_URL", "https://unidos.example.invalid/crono");
  vi.resetModules();
  const { default: config } = await import("../next.config");
  const onlyRoot = async (c: typeof config) =>
    (await c.redirects!()).filter((rule) => rule.source === "/");
  expect(await onlyRoot(config)).toEqual([
    {
      source: "/",
      destination: "https://unidos.example.invalid/crono/",
      basePath: false,
      permanent: false,
    },
  ]);
  vi.stubEnv("APP_URL", "https://user:pass@example.invalid/crono");
  await expect(config.redirects!()).rejects.toThrow("APP_URL");
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "");
  vi.resetModules();
  const { default: root } = await import("../next.config");
  expect(await onlyRoot(root)).toEqual([]);
});

it("el atajo crono.<dominio> lleva a la app sin depender de la portada", async () => {
  vi.stubEnv("NEXT_PUBLIC_BASE_PATH", "/crono");
  vi.stubEnv("APP_URL", "https://unidos.example.invalid/crono");
  vi.resetModules();
  const { default: config } = await import("../next.config");
  expect((await config.redirects!())[0]).toEqual({
    source: "/:path*",
    has: [{ type: "host", value: "crono.unidos.example.invalid" }],
    destination: "https://unidos.example.invalid/crono/",
    basePath: false,
    permanent: false,
  });
});
