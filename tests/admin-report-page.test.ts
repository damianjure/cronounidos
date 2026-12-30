import { beforeEach, expect, it, vi } from "vitest";
import { isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import Reports from "../src/app/(interno)/administracion/reportes/page";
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
      : name === "timing_report"
        ? { data: [], error: null }
        : {
            data: {
              teams: [{ team: "Media", required: 4, confirmed: 3 }],
              people: [{ person: "Ana Ficticia", assignments: 5, declined: 1 }],
            },
            error: null,
          },
  );
});
it("shows coverage with a percentage and load per person for the chosen period", async () => {
  const html = renderToStaticMarkup(
    await Reports({
      searchParams: Promise.resolve({
        desde: "2029-01-01",
        hasta: "2029-03-31",
      }),
    }),
  );
  expect(m.rpc).toHaveBeenCalledWith("admin_report", {
    p_org: "org",
    p_from: "2029-01-01",
    p_to: "2029-03-31",
  });
  expect(html).toContain("<caption>Cobertura por equipo</caption>");
  expect(html).toContain("<td>Media</td><td>4</td><td>3</td><td>75%</td>");
  expect(html).toContain("<td>Ana Ficticia</td><td>5</td><td>1</td>");
  expect(html).toContain('<th scope="col">Reuniones</th>');
  expect(html).toContain("5 participaciones, 1 respondió");
});
it("answers the shared 404 without loading report data when unprivileged", async () => {
  m.rpc.mockResolvedValue({ data: false, error: null });
  await expect(Reports({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "404",
  );
  expect(m.rpc).toHaveBeenCalledTimes(1);
});

it("keeps permission lookup failures as technical errors", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "unavailable" } });
  await expect(Reports({ searchParams: Promise.resolve({}) })).rejects.toThrow(
    "No se pudieron verificar los permisos.",
  );
});
it("defaults to the last 90 days and ignores malformed dates", async () => {
  const { reportRange } = await import("@/lib/reports");
  expect(reportRange({}, new Date("2029-04-01T12:00:00Z"))).toEqual({
    from: "2029-01-01",
    to: "2029-04-01",
  });
  expect(
    reportRange(
      { desde: "1/1/2029", hasta: "2029-02-01" },
      new Date("2029-04-01T12:00:00Z"),
    ),
  ).toEqual({
    from: "2029-01-01",
    to: "2029-02-01",
  });
});

const at = (minute: number) =>
  new Date(Date.parse("2029-02-03T13:00:00Z") + minute * 60000).toISOString();
it("shows planned against real times per finished meeting, in minutes", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : name === "timing_report"
        ? {
            data: [
              {
                meetingId: "96000000-0000-4000-8000-000000000300",
                title: "Celebración",
                date: "2029-02-03",
                plannedStart: at(0),
                startedAt: at(2),
                closedAt: at(30),
                plannedSeconds: 1800,
                actualSeconds: 1680,
                blocks: [
                  {
                    name: "Bienvenida",
                    plannedStart: at(0),
                    plannedSeconds: 600,
                    actualStart: at(2),
                    actualSeconds: 720,
                  },
                  {
                    name: "Mensaje",
                    plannedStart: at(10),
                    plannedSeconds: 1200,
                    actualStart: at(14),
                    actualSeconds: 960,
                  },
                ],
              },
            ],
            error: null,
          }
        : { data: { teams: [], people: [] }, error: null },
  );
  const html = renderToStaticMarkup(
    await Reports({ searchParams: Promise.resolve({}) }),
  );
  expect(m.rpc).toHaveBeenCalledWith(
    "timing_report",
    expect.objectContaining({ p_org: "org" }),
  );
  expect(html).toContain("Puntualidad");
  const summary = html.match(
    /<summary class="timing-summary">.*?<\/summary>/s,
  )?.[0];
  expect(summary).toBeDefined();
  // Name and date, then three labelled figures; each label sits beside its value.
  expect(summary).toContain("<strong>Celebración</strong>");
  expect(summary).toMatch(/A tiempo<\/span><strong>1 de 2<\/strong>/);
  expect(summary).toMatch(/Empezó<\/span><strong>2 min después<\/strong>/);
  expect(summary).toMatch(
    /Duró<\/span><strong>28 de 30 min<\/strong><span class="muted">2 min menos<\/span>/,
  );
  expect(html).toContain(
    "<td>Bienvenida</td><td>10:00</td><td>10:02</td><td>2 min después</td><td>10 min</td><td>12 min</td><td>2 min más</td>",
  );
});
it("a timing report failure does not hide the rest of the reports", async () => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : name === "timing_report"
        ? { data: null, error: { message: "db" } }
        : { data: { teams: [], people: [] }, error: null },
  );
  const html = renderToStaticMarkup(
    await Reports({ searchParams: Promise.resolve({}) }),
  );
  expect(html).toContain("<caption>Cobertura por equipo</caption>");
  expect(html).toContain("No se pudo calcular la puntualidad");
});

it("keys two people with the same name apart", async () => {
  const same = { person: "Ana Ficticia", assignments: 1, declined: 0 };
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission"
      ? { data: true, error: null }
      : name === "timing_report"
        ? { data: [], error: null }
        : { data: { teams: [], people: [same, same] }, error: null },
  );
  const keys: string[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!isValidElement<{ children?: unknown }>(node)) return;
    if (node.type === "tr" && node.key !== null) keys.push(node.key);
    walk(node.props.children);
  };
  walk(await Reports({ searchParams: Promise.resolve({}) }));
  expect(keys).toHaveLength(2);
  expect(new Set(keys).size).toBe(2);
});

it("says early, on time and equal in words, never with a sign", async () => {
  const { sayDuration, sayStart } = await import("../src/lib/reports");
  expect([-42, 0, 3, 90, null].map(sayStart)).toEqual([
    "42 min antes",
    "En hora",
    "3 min después",
    "1 h 30 min después",
    "—",
  ]);
  expect([-12, 0, 2, null].map(sayDuration)).toEqual([
    "12 min menos",
    "Lo previsto",
    "2 min más",
    "—",
  ]);
});
