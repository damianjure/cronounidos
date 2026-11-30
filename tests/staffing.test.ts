import { expect, it } from "vitest";
import {
  staffing,
  blockStaffing,
  configureRequest,
  staffRequest,
} from "@/lib/staffing/model";
import { matrixSummary, type MatrixRow } from "@/lib/staffing/coverage";
const id = "10000000-0000-4000-8000-000000000001";
it("valida cantidad, prioridad y confirmación explícita", () => {
  const p = {
    meetingId: id,
    teamId: id,
    roleId: id,
    version: "2",
    priority: "critical",
    quantity: "2",
  };
  expect(configureRequest.parse(p).quantity).toBe(2);
  expect(configureRequest.safeParse({ ...p, quantity: 0 }).success).toBe(false);
  expect(configureRequest.safeParse({ ...p, quantity: 21 }).success).toBe(
    false,
  );
  expect(
    staffRequest.safeParse({
      meetingId: id,
      positionId: id,
      personId: id,
      version: 1,
      expected: null,
      status: null,
      respondedAt: null,
    }).success,
  ).toBe(false);
});
it("matriz excluye opcionales y exige críticos incluso al 90%", () => {
  const base = {
    meetingId: id,
    teamId: id,
    roleId: id,
    teamName: "Equipo",
    roleName: "Rol",
  };
  const optional = {
    ...base,
    priority: "optional",
    status: "confirmed",
  } as MatrixRow;
  expect(matrixSummary([optional]).color).toBe("gray");
  const rows = Array.from(
    { length: 9 },
    () => ({ ...base, priority: "required", status: "confirmed" }) as MatrixRow,
  );
  expect(
    matrixSummary([...rows, { ...base, priority: "critical", status: null }])
      .color,
  ).toBe("yellow");
  expect(matrixSummary(rows).color).toBe("green");
  expect(
    matrixSummary([{ ...base, priority: "required", status: "unavailable" }])
      .color,
  ).toBe("red");
});
it("límites de color de la matriz: 60 % amarillo, 90 % verde sin críticos pendientes", () => {
  const base = {
    meetingId: id,
    teamId: id,
    roleId: id,
    teamName: "Equipo",
    roleName: "Rol",
  };
  const rows = (confirmed: number, total: number) =>
    Array.from(
      { length: total },
      (_, i) =>
        ({
          ...base,
          priority: "required",
          status: i < confirmed ? "confirmed" : "pending",
        }) as MatrixRow,
    );
  expect(matrixSummary(rows(5, 9)).color).toBe("red"); // 55,6 %
  expect(matrixSummary(rows(6, 10)).color).toBe("yellow"); // 60 % exacto
  expect(matrixSummary(rows(8, 9)).color).toBe("yellow"); // 88,9 %
  expect(matrixSummary(rows(9, 10)).color).toBe("green"); // 90 % exacto
  const optional = { ...base, priority: "optional", status: "confirmed" };
  expect(matrixSummary([optional as MatrixRow]).total).toBe(0);
});

it("la página de Puestos conoce «Aún no lo sé» como estado propio (se lee «Aún no sabe»)", () => {
  const row = {
    id: crypto.randomUUID(),
    personId: crypto.randomUUID(),
    personName: "Persona ficticia",
    teamId: null,
    roleName: "Cámara 1",
  };
  expect(
    blockStaffing
      .parse([
        { ...row, status: "unsure" },
        { ...row, status: "confirmed" },
      ])
      .map((r) => r.status),
  ).toEqual(["unsure", "confirmed"]);
  expect(() => blockStaffing.parse([{ ...row, status: "maybe" }])).toThrow();
});

it("el historial de Puestos acepta quién reemplazó, y una lectura vieja sin eso sigue válida", () => {
  const base = (history: unknown[]) => ({
    meetingId: id,
    title: "Domingo",
    version: 1,
    closed: false,
    teams: [
      {
        id,
        name: "Sonido",
        configure: false,
        roles: [],
        people: [],
        positions: [
          {
            id,
            role: "Consola",
            priority: "required",
            index: 1,
            assignment: null,
            history,
          },
        ],
      },
    ],
  });
  const row = { personName: "Ana", status: "pending", replaced: true };
  const withWho = staffing.parse(
    base([
      { ...row, replacementPersonId: id, replacementName: "Beto Ficticio" },
    ]),
  );
  expect(withWho.teams[0].positions[0].history[0]).toMatchObject({
    replacementPersonId: id,
    replacementName: "Beto Ficticio",
  });
  expect(staffing.safeParse(base([row])).success).toBe(true);
});
