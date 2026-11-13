import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";

const m = vi.hoisted(() => ({ ctx: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ accessContext: m.ctx }));
import Settings from "../src/app/configuracion/page";

const render = async () => {
  const { prelude } = await prerender(
    await Settings({ searchParams: Promise.resolve({}) }),
  );
  return (await new Response(prelude).text()).replaceAll("<!-- -->", "");
};
const as = (state: string, admin = false) => {
  m.rpc.mockResolvedValue({ data: admin, error: null });
  m.ctx.mockResolvedValue(
    state === "approved"
      ? { state, orgId: "org", user: { id: "u" }, client: { rpc: m.rpc } }
      : { state },
  );
};
beforeEach(() => vi.resetAllMocks());

it("groups device preferences under «Este dispositivo» and drops the setup text", async () => {
  as("anonymous");
  const html = await render();
  expect(html).toContain("Este dispositivo");
  expect(html).toContain("<h3>Tema</h3>");
  expect(html).toContain("<h3>Zona horaria</h3>");
  expect(html).not.toContain("Conexión y puesta en marcha");
  expect(html).not.toContain("docs/SETUP.md");
});

it("«Estado del sistema» is only for administrators", async () => {
  as("approved", true);
  const admin = await render();
  expect(admin).toContain("Estado del sistema");
  expect(admin).toContain("Conexión, correo y migraciones");
  expect(admin).toContain('href="/administracion/diagnostico"');
  expect(m.rpc).toHaveBeenCalledWith("has_permission", {
    p_org: "org",
    p_permission: "administer",
    p_team: null,
  });
  for (const state of ["anonymous", "pending", "unconfigured"] as const) {
    as(state);
    expect(await render()).not.toContain("Estado del sistema");
  }
  as("approved", false);
  expect(await render()).not.toContain("Estado del sistema");
});

it("a failed permission lookup shows no system status", async () => {
  m.ctx.mockResolvedValue({
    state: "approved",
    orgId: "org",
    user: { id: "u" },
    client: { rpc: async () => ({ data: null, error: { message: "db" } }) },
  });
  expect(await render()).not.toContain("Estado del sistema");
});

it("keeps rendering the device settings when the session check throws", async () => {
  m.ctx.mockRejectedValue(new Error("No se pudo verificar la sesión."));
  const html = await render();
  expect(html).toContain("Este dispositivo");
  expect(html).not.toContain("Estado del sistema");
});

it("offers the personal reminder hour (17:00 by default) only to someone signed in (E18 T4)", async () => {
  as("approved");
  const html = await render();
  expect(html).toContain("Recordatorios de tareas");
  expect(html).toContain("Avisarme el día anterior a las");
  expect(html).toMatch(/<option value="17" selected[^>]*>17:00<\/option>/);
  as("anonymous");
  expect(await render()).not.toContain("Recordatorios de tareas");
});
