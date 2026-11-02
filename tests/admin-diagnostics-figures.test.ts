import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import Diagnostics from "../src/app/(interno)/administracion/diagnostico/page";

const err = (event: string, count: number) => ({
  event,
  area: null,
  name: null,
  digest: null,
  count,
  firstAt: "2026-11-01T13:00:00.000Z",
  lastAt: "2026-11-01T13:40:00.000Z",
  devices: ["android"],
});
const metric = (p95: number) => ({
  meetingId: null,
  meetingTitle: "Piloto",
  event: "live_update",
  n: 30,
  p50: 400,
  p95,
  max: p95 + 100,
});
const mount = (errors: unknown[], metrics: unknown[]) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : { data: { errors, metrics }, error: null },
  );
};
const render = async () =>
  renderToStaticMarkup(
    await Diagnostics({ searchParams: Promise.resolve({}) }),
  );
beforeEach(() => vi.resetAllMocks());

it("opens with the figures, before the detail tables", async () => {
  mount([err("client_error", 4)], [metric(980)]);
  const html = await render();
  const figures = html.indexOf("Cifras del período");
  expect(figures).toBeGreaterThan(-1);
  expect(figures).toBeLessThan(html.indexOf("<caption>Fallas agrupadas"));
  expect(html).toContain("4 fallas");
  expect(html).toContain("Tiempo real: estable");
  expect(html).toContain("Pantalla nueva: 980 ms");
  expect(html).toContain('data-state="ok"');
});

it("says in words when real time dropped or the 1 s goal is missed", async () => {
  mount([err("realtime_fallback", 3)], [metric(1200)]);
  const html = await render();
  expect(html).toContain("Tiempo real: se cayó 3 veces");
  expect(html).toContain('data-state="bad"');
  expect(html).toContain("supera el objetivo de 1 s");
  expect(html).toContain('data-state="warn"');
});

it("without data nothing is declared healthy", async () => {
  mount([], []);
  const html = await render();
  expect(html).toContain("Sin fallas registradas");
  expect(html).toContain("Pantalla nueva: sin mediciones");
  expect(html).toContain('data-state="none"');
});

it("the detail tables are folded, closed by default", async () => {
  mount([err("client_error", 1)], [metric(500)]);
  const html = await render();
  expect(html).toMatch(
    /<details class="panel report-table"(?![^>]*\bopen\b)[^>]*><summary>Fallas agrupadas/,
  );
  expect(html).toMatch(
    /<details class="panel report-table"(?![^>]*\bopen\b)[^>]*><summary>Métricas del vivo/,
  );
});
