import { beforeEach, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({ access: vi.fn(), headers: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({
  accessContext: m.access,
  enforceProfileGate: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: m.headers }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`redirect:${to}`);
  },
}));
import Account from "../src/app/cuenta/page";
import More from "../src/app/mas/page";

beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({ state: "anonymous" });
  m.headers.mockResolvedValue(new Headers());
});

const pages = [
  { path: "/cuenta", run: () => Account({}) },
  { path: "/mas", run: () => More() },
];

it.each(pages)(
  "returns anonymous $path links with their query after sign-in",
  async ({ path, run }) => {
    const destination = `${path}?tab=datos&origen=correo`;
    m.headers.mockResolvedValue(new Headers({ "x-crono-path": destination }));
    await expect(run()).rejects.toEqual(
      new Error(`redirect:/ingresar?volver=${encodeURIComponent(destination)}`),
    );
  },
);

it.each(pages)(
  "keeps plain sign-in for $path without a safe request path",
  async ({ run }) => {
    for (const path of [null, "//example.test", "/x/../ingresar"]) {
      m.headers.mockResolvedValue(
        new Headers(path ? { "x-crono-path": path } : {}),
      );
      await expect(run()).rejects.toEqual(new Error("redirect:/ingresar"));
    }
    m.headers.mockRejectedValue(new Error("no request"));
    await expect(run()).rejects.toEqual(new Error("redirect:/ingresar"));
  },
);

it("keeps unconfigured and pending account redirects", async () => {
  for (const [state, membership, target] of [
    ["unconfigured", undefined, "/ingresar"],
    ["pending", "pending", "/completar-perfil"],
    ["pending", "suspended", "/pendiente"],
  ]) {
    m.access.mockResolvedValue({ state, membership });
    await expect(Account({})).rejects.toThrow(`redirect:${target}`);
  }
});

it("keeps the pending Más redirect", async () => {
  m.access.mockResolvedValue({ state: "pending" });
  await expect(More()).rejects.toThrow("redirect:/pendiente");
});
