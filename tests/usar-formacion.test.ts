import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

// Etapa C: «Usar una formación» en Equipo. Reusa la consulta de siempre, nunca
// asigna y vuelve a Equipo con la misma reunión.
const m = vi.hoisted(() => ({ rpc: vi.fn(), access: vi.fn() }));
vi.mock("@/lib/auth", () => ({ requireAccess: m.access }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (to: string) => {
    throw new Error(`REDIRECT:${to}`);
  },
}));

import { consultFormation } from "@/app/(interno)/mi-area/equipo/actions";
import { UseFormation } from "@/components/formations/use-formation";
import { canUseFormation } from "@/lib/formations";
import { preparationLink } from "@/app/(interno)/mi-area/prep-link";

const TEAM = "11111111-1111-4111-8111-111111111111";
const MEETING = "22222222-2222-4222-8222-222222222222";
const FORMATION = "33333333-3333-4333-8333-333333333333";
const DATE = "2027-01-10";
const full = [
  {
    id: FORMATION,
    name: "Banda completa",
    members: [
      {
        personId: TEAM,
        name: "Ana",
        roleId: MEETING,
        roleName: "Voz",
      },
    ],
  },
];

async function consult(extra: Record<string, string>) {
  const form = new FormData();
  form.set("teamId", TEAM);
  form.set("formation", FORMATION);
  form.set("dates", DATE);
  for (const [k, v] of Object.entries(extra)) form.set(k, v);
  try {
    await consultFormation(form);
  } catch (e) {
    return (e as Error).message.replace("REDIRECT:", "");
  }
  return "no redirect";
}
const equipo = { back: "equipo", meeting: MEETING };
const toEquipo = (tail: string) =>
  `/mi-area?area=${TEAM}&meeting=${MEETING}&${tail}`;

beforeEach(() => {
  m.rpc.mockReset().mockResolvedValue({ error: null });
  m.access.mockReset().mockResolvedValue({
    state: "approved",
    client: { rpc: m.rpc },
  });
});

describe("el botón se ve solo cuando sirve", () => {
  const base = {
    responsible: true,
    formations: full,
    uncovered: 2,
    closed: false,
  };
  it("lo ve el Responsable con formaciones con gente y puestos sin cubrir", () => {
    expect(canUseFormation(base)).toBe(true);
  });
  it("no lo ve quien no es Responsable", () => {
    expect(canUseFormation({ ...base, responsible: false })).toBe(false);
  });
  it("no aparece sin formaciones, ni con formaciones vacías", () => {
    expect(canUseFormation({ ...base, formations: [] })).toBe(false);
    expect(
      canUseFormation({
        ...base,
        formations: [{ ...full[0], members: [] }],
      }),
    ).toBe(false);
  });
  it("no aparece si no hay puestos sin cubrir o la reunión está cerrada", () => {
    expect(canUseFormation({ ...base, uncovered: 0 })).toBe(false);
    expect(canUseFormation({ ...base, closed: true })).toBe(false);
  });
});

describe("la hoja", () => {
  const html = renderToStaticMarkup(
    createElement(UseFormation, {
      teamId: TEAM,
      meeting: { id: MEETING, date: DATE },
      formations: full,
      freeRoles: ["Voz", "Guitarra"],
    }),
  );
  it("tiene el botón de contorno y las formaciones con su gente", () => {
    expect(html).toContain("Usar una formación");
    expect(html).toContain("button-outline");
    expect(html).toContain("Banda completa");
    expect(html).toContain("1 persona");
  });
  it("lleva la fecha y la reunión elegidas y pide volver a Equipo", () => {
    expect(html).toMatch(/name="dates"[^>]*value="2027-01-10"/);
    expect(html).toMatch(/name="meeting"[^>]*value="2222/);
    expect(html).toMatch(/name="back"[^>]*value="equipo"/);
  });
  it("explica que nadie queda asignado sin decir que puede", () => {
    expect(html).toMatch(/queda en su puesto, si está libre/);
  });
});

describe("al volver a Equipo", () => {
  it("el éxito vuelve con la misma reunión", async () => {
    expect(await consult(equipo)).toBe(toEquipo("ok=consultada"));
    expect(m.rpc).toHaveBeenCalledWith(
      "request_availability_from_formation",
      expect.objectContaining({ p_team: TEAM, p_formation: FORMATION }),
    );
  });
  it.each([
    ["42501", "permiso"],
    ["CU107", "fechas"],
    ["CU507", "vacia"],
    ["XX000", "guardar"],
  ])("el error %s vuelve con la misma reunión (%s)", async (code, key) => {
    m.rpc.mockResolvedValue({ error: { code, message: "x" } });
    expect(await consult(equipo)).toBe(toEquipo(`error=${key}`));
  });
  it("una formación inválida también vuelve con la misma reunión", async () => {
    expect(await consult({ ...equipo, formation: "nada" })).toBe(
      toEquipo("error=formacion"),
    );
    expect(m.rpc).not.toHaveBeenCalled();
  });
  it("sin la marca de Equipo el regreso no cambia", async () => {
    expect(await consult({})).toBe(
      `/mi-area/equipo?area=${TEAM}&tab=disponibilidad&ok=consultada`,
    );
    m.rpc.mockResolvedValue({ error: { code: "42501", message: "x" } });
    expect(await consult({})).toBe(
      `/mi-area/equipo?area=${TEAM}&tab=disponibilidad&error=permiso`,
    );
  });
  it("nunca redirige a una dirección que no está en la lista", async () => {
    for (const bad of [
      { back: "https://evil.example", meeting: MEETING },
      { back: "equipo", meeting: "//evil.example" },
      { back: "equipo", meeting: "../x" },
    ])
      expect(await consult(bad)).toBe(
        `/mi-area/equipo?area=${TEAM}&tab=disponibilidad&ok=consultada`,
      );
  });
});

describe("la fila de preparación", () => {
  it("Música va a su Setlist y Multimedia a su Material", () => {
    expect(preparationLink("music", MEETING)).toEqual({
      title: "Setlist",
      href: `/repertorio/${MEETING}`,
    });
    expect(preparationLink("multimedia", MEETING)).toEqual({
      title: "Material",
      href: `/material/${MEETING}`,
    });
  });
  it("los demás equipos no tienen fila", () => {
    for (const key of ["sound", "stream", "program", null])
      expect(preparationLink(key, MEETING)).toBeNull();
  });
  it("Equipo la dibuja y usa la hoja solo para el Responsable", () => {
    const page = readFileSync("src/app/(interno)/mi-area/page.tsx", "utf8");
    expect(page).toContain("preparationLink(");
    const missing = readFileSync(
      "src/components/meeting/positions-missing.tsx",
      "utf8",
    );
    expect(missing).toContain("canUseFormation(");
    expect(missing).toContain("<UseFormation");
    // Nunca asigna directo.
    expect(missing + readFileSync("src/lib/formations.ts", "utf8")).not.toMatch(
      /staff_meeting_position|insert into public\.assignments/,
    );
  });
});
