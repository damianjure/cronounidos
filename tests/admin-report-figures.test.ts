import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import Reports from "../src/app/(interno)/administracion/reportes/page";

const mount = (report: unknown) => {
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : name === "timing_report"
        ? { data: [], error: null }
        : { data: report, error: null },
  );
};
const render = async () =>
  renderToStaticMarkup(
    await Reports({
      searchParams: Promise.resolve({
        desde: "2029-01-01",
        hasta: "2029-03-31",
      }),
    }),
  );
beforeEach(() => vi.resetAllMocks());

it("opens with figures: coverage and assignments, before the tables", async () => {
  mount({
    teams: [
      { team: "Media", required: 4, confirmed: 3 },
      { team: "Música", required: 6, confirmed: 3 },
    ],
    people: [
      { person: "Ana Ficticia", assignments: 5, declined: 1 },
      { person: "Luis Ficticio", assignments: 3, declined: 0 },
    ],
  });
  const html = await render();
  const figures = html.indexOf(
    'class="ink-card" aria-labelledby="report-summary"',
  );
  expect(figures).toBeGreaterThan(-1);
  expect(figures).toBeLessThan(html.indexOf("<caption>Cobertura por equipo"));
  expect(html).toContain("60%");
  expect(html).toContain("width:60%");
  expect(html).toContain("6 de 10 puestos requeridos confirmados");
  expect(html).toContain("8 participaciones, 1 respondió «No puedo»");
});

it("with no required positions it does not invent a percentage", async () => {
  mount({ teams: [], people: [] });
  const html = await render();
  expect(html).toContain("Sin puestos requeridos en el período");
  expect(html).not.toContain("summary-bar");
  expect(html).toContain("0 participaciones");
});

it("the two tables are folded and closed by default", async () => {
  mount({ teams: [{ team: "Media", required: 1, confirmed: 1 }], people: [] });
  const html = await render();
  expect(html).toMatch(
    /<details class="panel report-table"(?![^>]*\bopen\b)[^>]*><summary>Cobertura por equipo/,
  );
  expect(html).toMatch(
    /<details class="panel report-table"(?![^>]*\bopen\b)[^>]*><summary>Carga por persona/,
  );
});
