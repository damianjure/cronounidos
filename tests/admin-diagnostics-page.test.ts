import { afterEach, beforeEach, expect, it, vi } from "vitest";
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
  expect(html).toContain("Pantalla muestra la actividad nueva");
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

it("answers the shared 404 without loading diagnostics when unprivileged", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  await expect(render()).rejects.toThrow("404");
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("keeps permission lookup failures as technical errors", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "unavailable" } });
  await expect(render()).rejects.toThrow(
    "No se pudieron verificar los permisos.",
  );
});

const withMail = (status: unknown) =>
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : name === "mail_provider_status"
        ? { data: status, error: null }
        : { data: backlog, error: null },
  );
const mail = {
  blockedSince: null,
  timezone: "America/Argentina/Buenos_Aires",
  failed: 0,
  review: 0,
};

afterEach(() => vi.useRealTimers());

it("shows since when mail is blocked and how much failed or waits for review", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-22T20:00:00Z"));
  withMail({
    ...mail,
    blockedSince: "2026-12-22T17:20:00Z",
    failed: 1,
    review: 2,
  });
  const html = await render();
  expect(m.rpc).toHaveBeenCalledWith("mail_provider_status", { p_org: "org" });
  expect(html).toContain(
    '<li data-state="bad">El correo está frenado desde las 14:20: revisá la clave o el crédito del proveedor</li>',
  );
  expect(html).toContain(
    '<li data-state="warn">Correo: 1 fallido, 2 en revisión</li>',
  );
});

it("says mail has nothing failed and no block, or that it could not be read", async () => {
  withMail(mail);
  const html = await render();
  expect(html).not.toContain("El correo está frenado");
  expect(html).toContain(
    '<li data-state="ok">Correo: sin fallidos ni en revisión</li>',
  );
  withMail(null);
  expect(await render()).toContain("Correo: no se pudo leer el estado");
});
