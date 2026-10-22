import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({
  access: vi.fn(),
  rpc: vi.fn(),
  upcoming: vi.fn(),
  confirmations: vi.fn(),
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
  m.confirmations.mockResolvedValue({ data: [], error: null });
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { email: "qa@cronounidos.invalid" },
    client: {
      rpc: (name: string, args: unknown) =>
        name === "confirmation_meetings"
          ? m.confirmations(name, args)
          : m.rpc(name, args),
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

it("sign-out and email live in the account section at the end, not the heading", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  const html = renderToStaticMarkup(await Dashboard());
  const account = html.indexOf("Tu cuenta");
  expect(account).toBeGreaterThan(html.indexOf("Tu próximo paso"));
  expect(html.indexOf("Cerrar sesión")).toBeGreaterThan(account);
  expect(html.indexOf("qa@cronounidos.invalid")).toBeGreaterThan(account);
});
it("assignments to answer list upcoming meetings with a link to respond", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.confirmations.mockResolvedValue({
    data: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        title: "Encuentro pasado",
        date: "2000-01-02",
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        title: "Encuentro A",
        date: "2099-11-01",
      },
      {
        id: "33333333-3333-4333-8333-333333333333",
        title: "Encuentro B",
        date: "2099-11-08",
      },
      {
        id: "44444444-4444-4444-8444-444444444444",
        title: "Encuentro C",
        date: "2099-11-15",
      },
      {
        id: "55555555-5555-4555-8555-555555555555",
        title: "Encuentro D",
        date: "2099-11-22",
      },
    ],
    error: null,
  });
  const html = renderToStaticMarkup(await Dashboard());
  expect(m.confirmations).toHaveBeenCalledWith("confirmation_meetings", {
    p_org: "org",
  });
  expect(html).toContain("Tus asignaciones");
  expect(html).toContain(
    'href="/confirmaciones?meeting=22222222-2222-4222-8222-222222222222"',
  );
  expect(html).toContain("1 de noviembre de 2099");
  expect(html).not.toContain("Encuentro pasado");
  expect(html).not.toContain("Encuentro D");
  expect(html.match(/>Responder</g)).toHaveLength(3);
});
it("without assignments to answer it says so", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  const html = renderToStaticMarkup(await Dashboard());
  expect(html).toContain("No tenés asignaciones para responder");
});
it("assignment lookup failure is not shown as an empty list", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  m.confirmations.mockResolvedValue({ data: null, error: { message: "db" } });
  await expect(Dashboard()).rejects.toThrow("No se pudo cargar tu inicio");
});
it("administrators see first-use steps until the organization is set up", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "onboarding_counts"
      ? {
          data: { teams: 1, people: 0, roles: 0, meetings: 0, members: 1 },
          error: null,
        }
      : { data: true, error: null },
  );
  const html = renderToStaticMarkup(await Dashboard());
  expect(html).toContain("Primeros pasos");
  expect(html).toContain(
    '<span class="visually-hidden">Hecho: </span>Crear los equipos',
  );
  expect(html).toContain('href="/personas?view=personas"');
  m.rpc.mockImplementation(async (name: string) =>
    name === "onboarding_counts"
      ? {
          data: { teams: 1, people: 1, roles: 1, meetings: 1, members: 2 },
          error: null,
        }
      : { data: true, error: null },
  );
  expect(renderToStaticMarkup(await Dashboard())).not.toContain(
    "Primeros pasos",
  );
});
it("non-administrators never see the first-use steps", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  expect(renderToStaticMarkup(await Dashboard())).not.toContain(
    "Primeros pasos",
  );
});
