import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
const m = vi.hoisted(() => ({ access: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ accessContext: m.access }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("404");
  },
  redirect: (path: string) => {
    throw new Error(`redirect:${path}`);
  },
}));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
import { requireDemoSession, redirectSignedIn } from "@/lib/auth-pages";
import Logout, { dynamic as logoutDynamic } from "@/app/salida/page";
import Update, { dynamic as updateDynamic } from "@/app/actualizar-clave/page";
import Login, { dynamic as loginDynamic } from "@/app/ingresar/page";
import Register, { dynamic as registerDynamic } from "@/app/registro/page";
import Recover, { dynamic as recoverDynamic } from "@/app/recuperar/page";
import LogoutCleanup from "@/components/logout-cleanup";
import System from "@/app/demo/sistema/page";
import Agenda from "@/app/demo/cronograma/page";
import Editor from "@/app/demo/editor/page";

it("offers sign in and the public agenda after sign out", () => {
  const html = renderToStaticMarkup(createElement(LogoutCleanup));
  expect(html).toContain('href="/ingresar"');
  expect(html).toContain('href="/"');
  expect(html).toMatch(/button-primary[^>]*>Ingresar/);
  expect(html).toMatch(/button-outline[^>]*>Ver agenda pública/);
});

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("CRONO_ENABLE_TEST_DEMOS", "");
  vi.stubEnv("E2E_SUPABASE_URL", "");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
});
it("hides demos in production even for signed-in users", async () => {
  vi.stubEnv("NODE_ENV", "production");
  m.access.mockResolvedValue({ state: "approved" });
  await expect(requireDemoSession()).rejects.toThrow("404");
});
it("allows authenticated demos in the explicit E2E environment", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("CRONO_ENABLE_TEST_DEMOS", "1");
  vi.stubEnv("E2E_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  m.access.mockResolvedValue({ state: "approved" });
  await expect(requireDemoSession()).resolves.toBeUndefined();
});
it.each(["anonymous", "unconfigured"])(
  "keeps E2E demos closed without a session (%s)",
  async (state) => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("CRONO_ENABLE_TEST_DEMOS", "1");
    vi.stubEnv("E2E_SUPABASE_URL", "http://127.0.0.1:54321/");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321/");
    m.access.mockResolvedValue({ state });
    await expect(requireDemoSession()).rejects.toThrow("404");
  },
);
it("does not enable demos against a remote E2E backend", async () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("CRONO_ENABLE_TEST_DEMOS", "1");
  vi.stubEnv("E2E_SUPABASE_URL", "https://example.com");
  m.access.mockResolvedValue({ state: "approved" });
  await expect(requireDemoSession()).rejects.toThrow("404");
});
it.each(["anonymous", "unconfigured"])("blocks demos for %s", async (state) => {
  m.access.mockResolvedValue({ state });
  await expect(requireDemoSession()).rejects.toThrow("404");
  // Each page checks before constructing its content (not just a layout guard).
  for (const page of [System, Agenda, Editor])
    await expect(page()).rejects.toThrow("404");
});
it.each(["pending", "approved"])(
  "allows signed-in demo access for %s",
  async (state) => {
    m.access.mockResolvedValue({ state });
    await expect(requireDemoSession()).resolves.toBeUndefined();
  },
);
it("does not bypass a session lookup failure", async () => {
  m.access.mockRejectedValue(new Error("lookup failed"));
  await expect(requireDemoSession()).rejects.toThrow("lookup failed");
});
it.each([
  ["approved", "/inicio"],
  ["pending", "/pendiente"],
])("redirects %s away from login forms", async (state, path) => {
  m.access.mockResolvedValue({ state });
  await expect(redirectSignedIn()).rejects.toThrow(`redirect:${path}`);
});
it.each(["anonymous", "unconfigured"])(
  "leaves login forms open for %s",
  async (state) => {
    m.access.mockResolvedValue({ state });
    await expect(redirectSignedIn()).resolves.toBeUndefined();
  },
);
it.each(["approved", "pending"])(
  "direct logout entry for %s asks to sign out instead of claiming success",
  async (state) => {
    m.access.mockResolvedValue({ state });
    const html = renderToStaticMarkup(await Logout());
    expect(html).toContain("Cerrar sesión");
    expect(html).not.toContain("Sesión cerrada");
  },
);
it("only a signed-out entry mounts device cleanup", async () => {
  m.access.mockResolvedValue({ state: "anonymous" });
  expect((await Logout()).type).toBe(LogoutCleanup);
});

it.each(["anonymous", "unconfigured"])(
  "does not offer password update without a session (%s)",
  async (state) => {
    m.access.mockResolvedValue({ state });
    await expect(Update()).rejects.toThrow("redirect:/ingresar?error=enlace");
  },
);
it.each([
  ["approved", "/inicio"],
  ["pending", "/pendiente"],
])("all entry forms redirect %s", async (state, path) => {
  m.access.mockResolvedValue({ state });
  await expect(Login({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    `redirect:${path}`,
  );
  await expect(Register()).rejects.toThrow(`redirect:${path}`);
  await expect(Recover()).rejects.toThrow(`redirect:${path}`);
});
it("an unavailable session does not claim logout succeeded", async () => {
  m.access.mockResolvedValue({ state: "unconfigured" });
  const html = renderToStaticMarkup(await Logout());
  expect(html).not.toContain("Sesión cerrada");
});

it("keeps session guards dynamic even when the build has no backend", () => {
  for (const mode of [
    loginDynamic,
    registerDynamic,
    recoverDynamic,
    logoutDynamic,
    updateDynamic,
  ])
    expect(mode).toBe("force-dynamic");
});
