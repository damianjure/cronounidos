import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  upcoming: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/app/auth/actions", () => ({ signOut: vi.fn() }));
vi.mock("@/components/submit-button", async () => {
  const React = await import("react");
  return {
    SubmitButton: ({ children }: { children: import("react").ReactNode }) =>
      React.createElement("button", null, children),
  };
});
import Dashboard from "../src/app/(interno)/inicio/page";
beforeEach(() => {
  vi.resetAllMocks();
  m.upcoming.mockResolvedValue({ data: [], error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { email: "qa@cronounidos.invalid" },
    client: {
      rpc: m.rpc,
      from: (table: string) => {
        if (table === "personal_notifications")
          return {
            select: () => ({
              is: () => Promise.resolve({ error: null, count: 0 }),
            }),
          };
        const chain = {
          select: () => chain,
          eq: () => chain,
          gte: () => chain,
          in: () => chain,
          order: () => chain,
          limit: m.upcoming,
        };
        return chain;
      },
    },
  });
});
it("planner gets creation CTA only through existing permission RPC", async () => {
  m.rpc.mockResolvedValue({ data: true, error: null });
  const html = renderToStaticMarkup(await Dashboard());
  expect(html).toContain("Preparar una reunión");
  expect(html).toContain('href="/cronograma/nueva"');
  expect(m.rpc).toHaveBeenCalledWith("can_edit_meetings", { p_org: "org" });
  expect(html).not.toContain("base de Crono");
});
it("reader gets consultation and no admin or creation affordance", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  const html = renderToStaticMarkup(await Dashboard());
  expect(html).toContain("Ver cronograma");
  expect(html).not.toContain("/cronograma/nueva");
  expect(html).not.toContain("Administrar accesos");
});
it("permission lookup failure is not a false lack-of-permission fallback", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "private db" } });
  await expect(Dashboard()).rejects.toThrow("No se pudo cargar tu inicio");
});

it("upcoming authorized list opens consultation without exposing edit", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.upcoming.mockResolvedValue({
    data: [
      {
        id: "meeting",
        title: "Encuentro DEMO",
        date: "2026-11-01",
        status: "published",
      },
    ],
    error: null,
  });
  const html = renderToStaticMarkup(await Dashboard());
  expect(html).toContain("/cronograma/meeting/ver");
  expect(html).toContain("1 de noviembre");
  expect(m.upcoming).toHaveBeenCalledWith(3);
});
