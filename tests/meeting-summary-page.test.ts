import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
vi.mock("@/lib/meeting-nav", () => ({
  loadMeetingNav: async () => ({ kind: "failure" }),
}));
// Only starts early what the mocked tabs would ask for.
vi.mock("@/components/meeting/warm-tabs", () => ({ warmTabs: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
import Summary from "../src/app/(interno)/cronograma/[id]/resumen/page";

const id = "11111111-1111-4111-8111-111111111111";
const data = {
  meetingId: id,
  title: "Reunión general",
  date: "2029-11-22",
  status: "published",
  positions: {
    total: 5,
    unassigned: 1,
    pending: 2,
    confirmed: 2,
    criticalUnassigned: 1,
  },
  tasks: { total: 2, required: 1, requiredDone: 0, unclaimed: 1 },
  attention: [
    { kind: "critical", label: "Consola · Sonido · sin asignar" },
    { kind: "task", label: "Preparar lecturas" },
  ],
  live: null,
};
const render = async () =>
  renderToStaticMarkup(await Summary({ params: Promise.resolve({ id }) }));
beforeEach(() => {
  vi.resetAllMocks();
  m.access.mockResolvedValue({ state: "approved", client: { rpc: m.rpc } });
});
it("muestra los bloques y cuenta los puestos sin mostrar ceros", async () => {
  m.rpc.mockResolvedValue({ data, error: null });
  const html = await render();
  for (const h of ["Necesitan atención", "Programa", "En vivo"])
    expect(html).toContain(`>${h}</h2>`);
  // «Puestos» and «Tareas» are tiles with their link, not panels.
  expect(html).toContain(">Puestos</span>");
  expect(html).toContain(">Tareas</span>");
  expect(html).toContain("<strong>2/5</strong>");
  expect(html).toContain("2 pendientes");
  expect(html).toContain("1 sin asignar");
  expect(html).toContain("1 sin encargado");
  // The summary's own line is read as role, team and state.
  expect(html).toContain(">Sin asignar</span>");
  expect(html).toContain("<strong>Consola</strong><small>Sonido</small>");
  // Without the task table the summary's line stands in, as pending.
  expect(html).toContain(">Pendiente</span>");
  expect(html).toContain("<strong>Preparar lecturas</strong>");
});
it("un error de lectura se dice y ofrece reintentar, nunca ceros", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  const html = await render();
  expect(html).toContain("No se pudo cargar el resumen");
  expect(html).toContain("Reintentar");
  expect(html).not.toContain("sin asignar");
});
it("sin asuntos dice que no hay nada pendiente", async () => {
  m.rpc.mockResolvedValue({ data: { ...data, attention: [] }, error: null });
  expect(await render()).toContain("Nada pendiente en esta reunión.");
});
it("R-9: una reunión terminada dice quién la cerró", async () => {
  m.rpc.mockResolvedValue({
    data: { ...data, live: "finished", closedBy: "Ana Ficticia" },
    error: null,
  });
  expect(await render()).toContain("Reunión terminada. Cerró Ana Ficticia.");
  m.rpc.mockResolvedValue({ data: { ...data, live: "finished" }, error: null });
  expect(await render()).toContain("Reunión terminada.");
});

it("R-10: a finished meeting sends the person to Cierre", async () => {
  m.rpc.mockResolvedValue({
    data: { ...data, status: "finished", live: "finished", attention: [] },
    error: null,
  });
  await expect(render()).rejects.toThrow("NEXT_REDIRECT");
});

it("an open meeting still asks for a missing responsable and offers its links", async () => {
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve({
      data:
        name === "participation_leads"
          ? [{ teamName: "Intercesión", chosen: false }]
          : data,
      error: null,
    }),
  );
  const open = await render();
  expect(open).toContain("Falta quién lidere");
  expect(open).toContain("Intercesión");
  expect(open).toContain(">Editar</a>");
});
