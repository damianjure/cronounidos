import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth", () => ({ requireAccess: vi.fn() }));
vi.mock("next/navigation", async (original) => ({
  ...(await original<typeof import("next/navigation")>()),
  useRouter: () => ({ refresh: vi.fn() }),
}));

import { TeamFaces } from "@/components/meeting/team-faces";
import { PositionsTeam } from "@/components/meeting/positions-team";
import { answerChip } from "@/lib/status-chip";
import type { PositionsBoard } from "@/lib/staffing/board";

const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
type Status = "pending" | "confirmed" | "unavailable" | "unsure";
const post = (n: number, who: [number, string, Status] | null) => ({
  id: uuid(n),
  role: `Rol ${n}`,
  priority: "required" as const,
  index: 1,
  history: [],
  assignment: who
    ? {
        id: uuid(n + 4),
        personId: uuid(who[0]),
        personName: who[1],
        status: who[2],
        respondedAt: null,
        note: null,
      }
    : null,
});
const faces = (positions: ReturnType<typeof post>[]) =>
  renderToStaticMarkup(h(TeamFaces, { positions }));

it("una cara por persona con iniciales y un punto con el color de su respuesta (el mismo tono que su chip)", () => {
  const html = faces([
    post(1, [1, "Ana Pérez", "confirmed"]),
    post(2, [2, "Beto Gómez", "pending"]),
    post(3, [3, "Carla Ruiz", "unavailable"]),
  ]);
  expect(html.match(/class="avatar avatar-sm"/g)).toHaveLength(3);
  for (const [initials, status] of [
    ["AP", "confirmed"],
    ["BG", "pending"],
    ["CR", "unavailable"],
  ] as const) {
    expect(html).toContain(`>${initials}</span>`);
    expect(html).toContain(`data-tone="${answerChip(status).tone}"`);
  }
  // El punto es decoración: el estado se dice con texto, nunca solo con color.
  expect(html).toMatch(/<span class="face-dot"[^>]*aria-hidden="true"/);
  expect(html).toContain("Ana Pérez · Confirmado");
  expect(html).toContain("Beto Gómez · Pendiente");
  expect(html).toContain("Carla Ruiz · No puede");
});

it("chip con el número: cuenta a quienes faltan por responder, «Aún no lo sé» incluido", () => {
  const html = faces([
    post(1, [1, "Ana Pérez", "confirmed"]),
    post(2, [2, "Beto Gómez", "pending"]),
    post(3, [3, "Carla Ruiz", "unsure"]),
    post(4, null),
  ]);
  expect(html).toContain("2 por confirmar");
  expect(html).toContain('class="st" data-tone="warn"');
  expect(faces([post(1, [1, "Ana Pérez", "confirmed"])])).not.toContain(
    "por confirmar",
  );
});

it("una persona con dos puestos sale una vez y gana lo que falta responder", () => {
  const html = faces([
    post(1, [1, "Ana Pérez", "confirmed"]),
    post(2, [1, "Ana Pérez", "pending"]),
  ]);
  expect(html.match(/class="avatar avatar-sm"/g)).toHaveLength(1);
  expect(html).toContain("Ana Pérez · Pendiente");
  expect(html).toContain("1 por confirmar");
});

it("lleva la leyenda de los estados con su texto y sin puestos asignados no dibuja nada", () => {
  const html = faces([post(1, [1, "Ana Pérez", "confirmed"])]);
  for (const status of ["confirmed", "pending", "unavailable"] as const)
    expect(html).toContain(`>${answerChip(status).label}<`);
  expect(faces([post(1, null), post(2, null)])).toBe("");
  expect(faces([])).toBe("");
});

it("el bloque del equipo en Personas las muestra y no pierde lo que ya tenía", () => {
  const positions = [
    post(1, [1, "Ana Pérez", "confirmed"]),
    post(2, [2, "Beto Gómez", "pending"]),
    post(3, null),
  ];
  const view = {
    meetingId: uuid(9),
    title: "Culto",
    version: 1,
    closed: false,
    teams: [
      {
        id: uuid(8),
        name: "Música",
        configure: false,
        roles: [],
        people: [],
        positions,
      },
    ],
  };
  const board = {
    view,
    leadByTeam: new Map(),
    byAvailability: (people: unknown[]) => people,
    personLabel: (person: { name: string }) => person.name,
  } as unknown as PositionsBoard;
  const html = renderToStaticMarkup(
    h(PositionsTeam, {
      id: uuid(9),
      board,
      teamId: uuid(8),
      back: "personas",
      only: "confirmed",
    }),
  );
  // Las caras no se filtran con el número del resumen: son el equipo entero.
  expect(html).toContain("Beto Gómez · Pendiente");
  expect(html).toContain("1 por confirmar");
  // Lo que ya había: título del equipo, la lista filtrada y la fila del puesto.
  expect(html).toContain("<h2>Música</h2>");
  expect(html).toContain("Rol 1 #1");
  expect(html).not.toContain("Rol 2 #1");
  // La ruta vieja de Puestos (sin `back`) queda como estaba.
  const legacy = renderToStaticMarkup(
    h(PositionsTeam, { id: uuid(9), board, teamId: uuid(8) }),
  );
  expect(legacy).not.toContain("team-faces");
  expect(legacy).not.toContain("por confirmar");
  expect(legacy).toContain("Rol 2 #1");
  // Puestos dice el avance de cada equipo; en Personas ya lo dice el resumen.
  expect(legacy).toContain("1 de 3 puestos requeridos confirmados");
  expect(html).not.toContain("puestos requeridos confirmados");
});
