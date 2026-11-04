import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import Diagnostics from "../src/app/(interno)/administracion/diagnostico/page";
const backlog = {
  errors: [
    {
      event: "live_action_error",
      area: "transition",
      name: "another_controller",
      digest: null,
      count: 4,
      firstAt: "2026-11-01T13:00:00.000Z",
      lastAt: "2026-11-01T13:40:00.000Z",
      devices: ["android", "ios"],
    },
  ],
  metrics: [
    {
      meetingId: "11111111-1111-4111-8111-111111111111",
      meetingTitle: "Piloto",
      event: "live_update",
      n: 30,
      p50: 420,
      p95: 980,
      max: 1300,
    },
    {
      meetingId: null,
      meetingTitle: null,
      event: "offline_copy_opened",
      n: 2,
      p50: 3_600_000,
      p95: 7_200_000,
      max: 7_200_000,
    },
  ],
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : { data: backlog, error: null },
  );
});
const render = async (dias?: string) =>
  renderToStaticMarkup(
    await Diagnostics({ searchParams: Promise.resolve({ dias }) }),
  );

it("groups failures and summarizes live metrics for the chosen period", async () => {
  const html = await render("30");
  expect(m.rpc).toHaveBeenCalledWith("diagnostic_backlog", {
    p_org: "org",
    p_days: 30,
  });
  expect(html).toContain("<caption>Fallas agrupadas</caption>");
  expect(html).toContain("Otra persona tenía el control");
  expect(html).toContain("<td>4</td>");
  expect(html).toContain("Android, iPhone");
  expect(html).toContain("<caption>Métricas del vivo</caption>");
  expect(html).toContain("Pantalla muestra el bloque nuevo");
  expect(html).toContain("<td>420 ms</td><td>980 ms</td><td>1,3 s</td>");
  expect(html).toContain("Sin reunión");
  expect(html).toContain("<td>60 min</td>");
});

it("defaults to 7 days and ignores unknown periods", async () => {
  await render("365");
  expect(m.rpc).toHaveBeenCalledWith("diagnostic_backlog", {
    p_org: "org",
    p_days: 7,
  });
});

it("says so when nothing failed and when the backlog cannot load", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : { data: { errors: [], metrics: [] }, error: null },
  );
  expect(await render()).toContain("Sin fallas registradas en el período.");
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : { data: null, error: { message: "x" } },
  );
  expect(await render()).toContain("No se pudo cargar el diagnóstico.");
});

it("shows the shared denial screen without loading diagnostics when unprivileged", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  const html = await render();
  expect(html).toContain("No tenés acceso a esto");
  expect(html).toContain("Hace falta el permiso de administración.");
  expect(html).toContain('href="/inicio">Volver a Inicio</a>');
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("keeps permission lookup failures as technical errors", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "unavailable" } });
  await expect(render()).rejects.toThrow(
    "No se pudieron verificar los permisos.",
  );
});
