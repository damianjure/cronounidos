import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  PAGE_SIZE,
  historyFilters,
  historyRpcArgs,
  historyWords,
} from "../src/lib/action-history";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("404");
  }),
}));
import History from "../src/app/(interno)/administracion/historial/page";

const team = "40000000-0000-4000-8000-000000000005";
const row = {
  at: "2026-11-01T10:05:00+00:00",
  source: "faculties",
  kind: "enabled",
  teamId: team,
  teamName: "Música",
  meetingId: null,
  meetingTitle: null,
  meetingDate: null,
  actorId: null,
  actorName: "Resp Música",
  subject: "Ana Ficticia",
  detail: { faculty: "x" },
};
const setup = (admin: boolean, history: unknown) => {
  m.rpc.mockImplementation(async (name: string) =>
    name === "has_permission" ? { data: admin, error: null } : history,
  );
};
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "org",
    client: { rpc: m.rpc },
  });
});
const render = async (q = {}) =>
  renderToStaticMarkup(await History({ searchParams: Promise.resolve(q) }));

it("shows a read failure as an error, never as an empty history", async () => {
  setup(true, { data: null, error: { message: "boom" } });
  const html = await render();
  expect(html).toContain("No se pudo leer el historial");
  expect(html).not.toContain("No hay acciones registradas");
});

it("shows an unreadable answer as an error too", async () => {
  setup(true, { data: { total: "x" }, error: null });
  expect(await render()).toContain("No se pudo leer el historial");
});

it("answers the shared 404 when the database says Forbidden", async () => {
  setup(false, { data: null, error: { message: "Forbidden" } });
  await expect(render()).rejects.toThrow("404");
});

it("lists who did what, with the admin tabs only for Administración", async () => {
  setup(true, { data: { total: 1, rows: [row] }, error: null });
  const admin = await render();
  expect(admin).toContain("Se habilitó una facultad · Ana Ficticia");
  expect(admin).toContain("Resp Música");
  expect(admin).toContain("Secciones de administración");
  setup(false, { data: { total: 1, rows: [row] }, error: null });
  const lead = await render();
  expect(lead).not.toContain("Secciones de administración");
  expect(lead).toContain("Ves las acciones de tu equipo");
});

it("says plainly when there is nothing, and offers no delete control", async () => {
  setup(true, { data: { total: 0, rows: [] }, error: null });
  const html = await render();
  expect(html).toContain("No hay acciones registradas con esos filtros");
  expect(html).not.toMatch(/Borrar|Eliminar/);
});

it("pages with the filters kept in the links", async () => {
  setup(true, {
    data: { total: PAGE_SIZE * 2 + 1, rows: [row] },
    error: null,
  });
  const html = await render({ fuente: "tasks", pagina: "2" });
  expect(m.rpc).toHaveBeenCalledWith(
    "action_history",
    expect.objectContaining({
      p_source: "tasks",
      p_limit: PAGE_SIZE,
      p_offset: PAGE_SIZE,
    }),
  );
  expect(html).toContain("fuente=tasks");
  expect(html).toContain("Anterior");
  expect(html).toContain("Siguiente");
});

it("drops malformed filters before they reach the database", () => {
  const f = historyFilters({
    equipo: "no-uuid",
    fuente: "x'; drop",
    desde: "ayer",
    hasta: "2026-13-99x",
    pagina: "-4",
  });
  expect(f).toEqual({
    team: null,
    source: null,
    from: null,
    to: null,
    page: 1,
  });
  expect(historyRpcArgs("o", f)).toMatchObject({ p_from: null, p_offset: 0 });
  expect(
    historyRpcArgs(
      "o",
      historyFilters({ desde: "2026-11-01", hasta: "2026-11-02" }),
    ),
  ).toMatchObject({
    p_from: "2026-11-01T00:00:00-03:00",
    p_to: "2026-11-02T23:59:59.999-03:00",
  });
});

it("words known actions in Spanish and falls back for new ones", () => {
  expect(historyWords({ source: "tasks", kind: "cancelled" })).toBe(
    "Se canceló una tarea",
  );
  expect(historyWords({ source: "tasks", kind: "nueva" })).toBe(
    "Tareas: nueva",
  );
});

it("words the live control handover actions instead of showing internal codes", () => {
  for (const kind of [
    "control_handover",
    "control_handover_offer",
    "control_handover_decline",
  ])
    expect(historyWords({ source: "live", kind })).not.toMatch(/control_/);
});
