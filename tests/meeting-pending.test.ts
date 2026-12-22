import { describe, expect, it } from "vitest";
import { meetingPending } from "@/lib/staffing/pending";
import { positionTally, criticalOpen } from "@/lib/staffing/positions-summary";
import type { z } from "zod";
import type { staffing } from "@/lib/staffing/model";

type View = z.infer<typeof staffing>;
const id = "10000000-0000-4000-8000-000000000001";
const post = (
  n: number,
  role: string,
  priority: "critical" | "required" | "optional",
  status: "confirmed" | "pending" | "unavailable" | "unsure" | null,
) => ({
  id: `20000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`,
  role,
  index: 1,
  priority,
  assignment: status
    ? {
        id: `30000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`,
        personId: `40000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`,
        personName: `Persona ${n}`,
        status,
      }
    : null,
});
const view = (
  teams: { name: string; positions: ReturnType<typeof post>[] }[],
) =>
  ({
    version: 1,
    closed: false,
    teams: teams.map((team, i) => ({
      id: `50000000-0000-4000-8000-00000000000${i}`,
      name: team.name,
      people: [],
      positions: team.positions,
    })),
  }) as unknown as View;

describe("meetingPending", () => {
  const v = view([
    {
      name: "Multimedia",
      positions: [
        post(1, "Letras", "required", "pending"),
        post(2, "Proyección", "critical", "pending"),
      ],
    },
    { name: "Transmisión", positions: [post(3, "Cámara", "required", null)] },
    { name: "Sonido", positions: [post(4, "Mezcla", "required", "confirmed")] },
    { name: "Música", positions: [post(5, "Percusión", "optional", null)] },
  ]);

  it("cuenta como Personas: sin opcionales, con el crítico primero", () => {
    const p = meetingPending(v, id)!;
    expect(p.headline).toBe("Faltan 3 requeridos");
    expect(p.detail).toBe("Proyección, Letras y Cámara");
    expect(p.critical).toBe(1);
    expect(p.critical).toBe(criticalOpen(v));
    expect(p.open.map((i) => i.title)).toEqual([
      "Proyección · Multimedia",
      "Letras · Multimedia",
      "Cámara · Transmisión",
    ]);
    // La misma cuenta que «N de M puestos confirmados» de Personas.
    expect(positionTally(v).confirmed).toBe(1);
    expect(Object.values(positionTally(v)).reduce((a, b) => a + b)).toBe(4);
    expect(p.open.length).toBe(3);
  });

  it("says «Falta 1 requerido» in the singular", () => {
    const one = view([
      { name: "Música", positions: [post(6, "Guitarra", "required", null)] },
    ]);
    expect(meetingPending(one, id)!.headline).toBe("Falta 1 requerido");
  });

  it("cada pendiente lleva a su fila de Personas con el filtro que abre su equipo", () => {
    const [crit, , vacant] = meetingPending(v, id, "inicio")!.open;
    expect(crit.action).toBe("Resolver");
    expect(crit.href).toBe(
      `/cronograma/${id}/personas?estado=pending&volver=inicio#puesto-${v.teams[0].positions[1].id}`,
    );
    expect(vacant.action).toBe("Asignar");
    expect(vacant.detail).toBe("Requerido · sin asignar");
    expect(vacant.href).toContain("estado=vacant");
  });

  it("lo resuelto lista los equipos completos; los opcionales no cuentan", () => {
    expect(meetingPending(v, id)!.resolved).toEqual(["Sonido"]);
  });

  it("«No puede» se resuelve con el filtro de no pueden", () => {
    const u = view([
      {
        name: "Sonido",
        positions: [post(1, "Mezcla", "required", "unavailable")],
      },
    ]);
    const item = meetingPending(u, id)!.open[0];
    expect(item.detail).toBe("Requerido · Persona 1 no puede");
    expect(item.href).toContain("estado=unavailable");
  });

  it("todo confirmado: «Todo cubierto» y sin pendientes", () => {
    const ok = view([
      {
        name: "Sonido",
        positions: [post(1, "Mezcla", "required", "confirmed")],
      },
    ]);
    const p = meetingPending(ok, id)!;
    expect(p).toMatchObject({
      headline: "Todo cubierto",
      ready: true,
      open: [],
    });
    expect(p.detail).toBe("1 de 1 puestos requeridos confirmados");
  });

  it("sin puestos requeridos no hay línea", () => {
    expect(
      meetingPending(
        view([
          { name: "Música", positions: [post(1, "Voz", "optional", null)] },
        ]),
        id,
      ),
    ).toBeNull();
  });
});
