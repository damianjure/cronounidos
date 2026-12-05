import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { TeamPositions } from "@/components/area/team-positions";
import { teamPositions } from "@/lib/staffing/team-positions";

const uid = (n: number) =>
  `30000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const meeting = uid(1);
const team = uid(2);
type Status = "pending" | "confirmed" | "unavailable" | "unsure";
const post = (
  n: number,
  role: string,
  priority: "critical" | "required" | "optional",
  status: Status | null,
  name = `Persona ${n}`,
) => ({
  id: uid(100 + n),
  role,
  priority,
  index: 1,
  assignment: status
    ? {
        id: uid(200 + n),
        personId: uid(300 + n),
        personName: name,
        status,
        respondedAt: null,
      }
    : null,
  history: [],
});
const view = (positions: ReturnType<typeof post>[], closed = false) => ({
  meetingId: meeting,
  title: "Domingo",
  version: 1,
  closed,
  teams: [
    {
      id: team,
      name: "Sonido",
      configure: false,
      roles: [],
      people: [],
      positions,
    },
    {
      id: uid(3),
      name: "Luces",
      configure: false,
      roles: [],
      people: [],
      positions: [post(9, "Luces", "critical", "confirmed")],
    },
  ],
});
const five = [
  post(1, "Consola", "critical", "confirmed", "Ana Ficticia"),
  post(2, "Monitores", "required", "pending"),
  post(3, "Escenario", "required", "confirmed"),
  post(4, "Cámara", "required", null),
  post(5, "Asistente", "optional", null),
  post(6, "Micrófonos", "required", "unavailable"),
];

describe("teamPositions", () => {
  it("cuenta como Inicio: sin opcionales, y solo lo confirmado suma", () => {
    const card = teamPositions(view(five), team)!;
    expect([card.confirmed, card.total]).toEqual([2, 5]);
    expect(card.rows.map((r) => r.role)).toEqual(five.map((p) => p.role));
  });

  it("pide a alguien en los puestos vacíos y en los que dijeron que no pueden", () => {
    const card = teamPositions(view(five), team)!;
    expect(card.rows.filter((r) => r.needsSomeone).map((r) => r.role)).toEqual([
      "Cámara",
      "Asistente",
      "Micrófonos",
    ]);
  });

  it("no hay tarjeta si el equipo no tiene puestos o no aparece", () => {
    expect(teamPositions(view([]), team)).toBeNull();
    expect(teamPositions(view(five), uid(99))).toBeNull();
  });
});

const client = (result: {
  data: unknown;
  error: { message: string } | null;
}) => ({
  rpc: vi.fn().mockResolvedValue(result),
});
const render = async (c: ReturnType<typeof client>) =>
  renderToStaticMarkup((await TeamPositions({ client: c, meeting, team }))!);

describe("TeamPositions", () => {
  it("muestra 2/5, quién está y lleva «Asignar» al puesto en la pantalla de Puestos", async () => {
    const c = client({ data: view(five), error: null });
    const html = await render(c);
    expect(c.rpc).toHaveBeenCalledWith("get_meeting_staffing", {
      p_meeting: meeting,
    });
    expect(html).toContain("2/5");
    expect(html).toContain("2 de 5 confirmados");
    expect(html).toContain("Ana Ficticia");
    expect(html).toContain(">AF<");
    expect(html).toContain("Sin asignar");
    expect(html).toContain("(opcional)");
    expect(html).toContain(
      `href="/cronograma/${meeting}/personas?equipo=${team}#puesto-${uid(104)}"`,
    );
    expect(html).toContain(">Reemplazar<");
    // Luces es de otro equipo.
    expect(html).not.toContain("Persona 9");
  });

  it("con la reunión cerrada no ofrece asignar", async () => {
    const html = await render(client({ data: view(five, true), error: null }));
    expect(html).toContain("2/5");
    expect(html).not.toContain("Asignar");
    expect(html).not.toContain("Reemplazar");
  });

  it("sin permiso para el equipo no dibuja nada", async () => {
    const c = client({ data: null, error: { message: "Forbidden" } });
    expect(await TeamPositions({ client: c, meeting, team })).toBeNull();
  });

  it("si la lectura falla lo dice, en vez de esconder la tarjeta", async () => {
    const html = await render(
      client({ data: null, error: { message: "timeout" } }),
    );
    expect(html).toContain("No pudimos cargar los puestos");
  });
});
