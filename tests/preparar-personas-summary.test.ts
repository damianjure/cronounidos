import { beforeEach, expect, it, vi } from "vitest";
import { prerender } from "react-dom/static";
import { staffing } from "../src/lib/staffing/model";
import { positionsSummary } from "../src/lib/staffing/positions-summary";

const m = vi.hoisted(() => ({ access: vi.fn(), rpc: vi.fn(), nav: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("@/lib/meeting-nav", () => ({
  loadMeetingNav: m.nav,
  hasPersonas: () => true,
}));
vi.mock("@/components/meeting/meeting-nav", () => ({ MeetingNav: () => null }));
import Personas from "../src/app/(interno)/cronograma/[id]/personas/page";

const meeting = "10000000-0000-4000-8000-000000000001";
const team = "20000000-0000-4000-8000-000000000001";
const n = (i: number) => `30000000-0000-4000-8000-00000000000${i}`;

const position = (
  i: number,
  role: string,
  priority: "critical" | "required" | "optional",
  status: "pending" | "confirmed" | "unavailable" | "unsure" | null,
) => ({
  id: n(i),
  role,
  priority,
  index: 1,
  assignment: status
    ? {
        id: n(i + 3),
        personId: n(i + 6),
        personName: "Persona Ficticia",
        status,
        respondedAt: null,
      }
    : null,
  history: [],
});
const view = (positions: ReturnType<typeof position>[]) =>
  staffing.parse({
    meetingId: meeting,
    title: "Culto ficticio",
    version: 1,
    closed: false,
    teams: [
      {
        id: team,
        name: "Cámara",
        configure: false,
        roles: [],
        people: [],
        positions,
      },
    ],
  });

it("resume «5 de 7 confirmados» y nombra lo que falta, sin contar lo opcional", () => {
  const s = positionsSummary(
    view([
      position(1, "Cámara 1", "critical", "confirmed"),
      position(2, "Cámara 2", "required", "pending"),
      position(3, "Streaming", "critical", null),
      position(4, "Luces", "optional", null),
    ]),
  );
  expect(s).toEqual({
    headline: "1 de 3 confirmados",
    missing: "Faltan Cámara 2 y Streaming",
  });
});
it("con más de dos faltantes suma «y N más»; con todo cubierto no dice qué falta", () => {
  const many = positionsSummary(
    view([
      position(1, "A", "required", "pending"),
      position(2, "B", "required", "unsure"),
      position(3, "C", "required", "unavailable"),
    ]),
  );
  expect(many?.missing).toBe("Faltan A, B y 1 más");
  const done = positionsSummary(
    view([position(1, "Cámara 1", "critical", "confirmed")]),
  );
  expect(done).toEqual({ headline: "1 de 1 confirmados", missing: null });
  expect(positionsSummary(view([position(1, "Luces", "optional", null)]))).toBe(
    null,
  );
});

const render = async () => {
  const { prelude } = await prerender(
    await Personas({ params: Promise.resolve({ id: meeting }) }),
  );
  return new Response(prelude).text();
};
const nav = (canStaff: boolean) => ({
  kind: "loaded",
  data: {
    title: "Culto ficticio",
    date: "2099-11-22",
    status: "draft",
    published: false,
    canPlan: true,
    canEdit: true,
    canShare: false,
    canStaff,
    teams: [],
  },
});
beforeEach(() => {
  m.rpc.mockReset();
  m.access.mockResolvedValue({
    state: "approved",
    orgId: "40000000-0000-4000-8000-000000000001",
    client: { rpc: m.rpc },
  });
});

it("la puerta a Puestos muestra el resumen cuando quien entra ve esa puerta", async () => {
  m.nav.mockResolvedValue(nav(true));
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_meeting_staffing"
      ? {
          data: view([
            position(1, "Cámara 1", "critical", "confirmed"),
            position(2, "Cámara 2", "required", "pending"),
          ]),
          error: null,
        }
      : { data: null, error: { message: "Forbidden" } },
  );
  const html = await render();
  expect(html).toContain("1 de 2 confirmados");
  expect(html).toContain("Faltan Cámara 2");
  expect(html).not.toContain("Quién cubre cada puesto y qué falta");
});
it("sin permiso de puestos no lee nada de más; si la lectura falla queda el texto fijo", async () => {
  m.nav.mockResolvedValue(nav(false));
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  await render();
  expect(m.rpc).not.toHaveBeenCalledWith(
    "get_meeting_staffing",
    expect.anything(),
  );
  m.nav.mockResolvedValue(nav(true));
  const html = await render();
  // The read failed: no summary and no list, but the door to Puestos stays.
  expect(html).not.toContain("confirmados");
  expect(html).not.toContain("Puestos por equipo");
  expect(html).toContain("Cobertura de puestos");
});

it("el resumen lleva el chip rojo con el crítico que falta y la lista dice cómo respondió cada persona", async () => {
  m.nav.mockResolvedValue(nav(true));
  m.rpc.mockImplementation(async (name: string) =>
    name === "get_meeting_staffing"
      ? {
          data: view([
            position(1, "Cámara 1", "critical", "confirmed"),
            position(2, "Cámara 2", "required", "pending"),
            position(3, "Streaming", "critical", null),
          ]),
          error: null,
        }
      : { data: null, error: { message: "Forbidden" } },
  );
  const html = await render();
  expect(html).toContain("1 crítico");
  expect(html).toContain("Puestos por equipo");
  expect(html).toContain("Cámara · Streaming · crítico");
  expect(html).toContain("Confirmado");
  expect(html).toContain("Pendiente");
  // The vacant post offers «Asignar»; «+ Asignar persona» closes the list.
  expect(html).toContain('aria-label="Asignar Streaming"');
  expect(html).toContain("+ Asignar persona");
  expect(html).toContain("Cómo funcionan los reemplazos");
});

it("quien no puede asignar no ve la lista ni «+ Asignar persona»", async () => {
  m.nav.mockResolvedValue(nav(false));
  m.rpc.mockResolvedValue({ data: null, error: { message: "Forbidden" } });
  const html = await render();
  expect(html).not.toContain("Asignar persona");
  expect(html).not.toContain("Puestos por equipo");
  expect(html).not.toContain("Cómo funcionan los reemplazos");
});
