import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn() }));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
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
it("muestra los cinco bloques y separa sin asignar de por confirmar", async () => {
  m.rpc.mockResolvedValue({ data, error: null });
  const html = await render();
  for (const h of [
    "Necesitan atención",
    "Programa",
    "Puestos",
    "Tareas",
    "Vivo",
  ])
    expect(html).toContain(`>${h}</h2>`);
  expect(html).toContain("Sin asignar 1");
  expect(html).toContain("Por confirmar 2");
  expect(html).toContain("Crítico");
  expect(html).toContain("Consola · Sonido · sin asignar");
});
it("un error de lectura se dice y ofrece reintentar, nunca ceros", async () => {
  m.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });
  const html = await render();
  expect(html).toContain("No se pudo cargar el resumen");
  expect(html).toContain("Reintentar");
  expect(html).not.toContain("Sin asignar");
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

it("R-10: una reunión finalizada no pide responsable ni ofrece «Editar»", async () => {
  m.rpc.mockImplementation((name: string) =>
    Promise.resolve({
      data:
        name === "participation_leads"
          ? [{ teamName: "Intercesión", chosen: false }]
          : { ...data, status: "finished", live: "finished", attention: [] },
      error: null,
    }),
  );
  const html = await render();
  expect(html).not.toContain("Falta elegir responsable");
  expect(html).not.toContain(">Editar</a>");
  expect(html).toContain("Nada pendiente en esta reunión.");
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
  expect(open).toContain("Falta elegir responsable");
  expect(open).toContain(">Editar</a>");
});
