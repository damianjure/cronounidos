import { expect, it } from "vitest";
import { staffing } from "../src/lib/staffing/model";
import {
  criticalOpen,
  parseTally,
  positionState,
  positionTally,
  positionsSummary,
  teamCoverage,
} from "../src/lib/staffing/positions-summary";

const meeting = "10000000-0000-4000-8000-000000000001";
const team = "20000000-0000-4000-8000-000000000001";
const n = (i: number) =>
  `30000000-0000-4000-8000-${String(i).padStart(12, "0")}`;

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
it("un solo faltante va en singular", () => {
  const one = positionsSummary(
    view([position(1, "Guitarra", "required", "pending")]),
  );
  expect(one?.missing).toBe("Falta Guitarra");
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

it("cuenta cada puesto en un solo casillero y «aún no lo sé» es pendiente", () => {
  const v = view([
    position(1, "A", "critical", "confirmed"),
    position(2, "B", "required", "confirmed"),
    position(3, "C", "required", "pending"),
    position(4, "D", "required", "unsure"),
    position(5, "E", "required", "unavailable"),
    position(6, "F", "optional", null),
    position(7, "G", "optional", "confirmed"),
  ]);
  const tally = positionTally(v);
  expect(tally).toEqual({
    confirmed: 3,
    pending: 2,
    unavailable: 1,
    vacant: 1,
  });
  // Lo contado es exactamente la cantidad de puestos de la reunión.
  expect(Object.values(tally).reduce((a, b) => a + b, 0)).toBe(7);
  expect(positionState(v.teams[0].positions[3])).toBe("pending");
  expect(positionState(v.teams[0].positions[5])).toBe("vacant");
});

it("una reunión sin puestos cuenta cero en todo", () => {
  expect(positionTally(view([]))).toEqual({
    confirmed: 0,
    pending: 0,
    unavailable: 0,
    vacant: 0,
  });
  expect(criticalOpen(view([]))).toBe(0);
});

it("solo los cuatro filtros conocidos se aceptan de la URL", () => {
  for (const key of ["confirmed", "pending", "unavailable", "vacant"])
    expect(parseTally(key)).toBe(key);
  for (const bad of [undefined, "", "todos", "constructor", "__proto__"])
    expect(parseTally(bad)).toBeNull();
});

it("la cobertura por equipo usa la regla de siempre y deja afuera los equipos sin puestos", () => {
  const v = staffing.parse({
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
        positions: [
          position(1, "Cámara 1", "critical", "confirmed"),
          position(2, "Cámara 2", "required", "pending"),
          position(3, "Luces", "optional", null),
        ],
      },
      {
        id: "20000000-0000-4000-8000-000000000002",
        name: "Sin puestos",
        configure: false,
        roles: [],
        people: [],
        positions: [],
      },
    ],
  });
  expect(teamCoverage(v, meeting)).toMatchObject([
    {
      id: team,
      name: "Cámara",
      confirmed: 1,
      total: 2,
      percent: 50,
      color: "red",
      criticalMissing: false,
    },
  ]);
});

it("lista un equipo sin puestos solo a quien puede cargarle el primero", () => {
  const empty = view([]);
  const ids = (v: ReturnType<typeof view>) =>
    teamCoverage(v, meeting).map((row) => row.id);
  const canConfigure = {
    ...empty,
    teams: [{ ...empty.teams[0]!, configure: true }],
  };
  expect(ids(canConfigure)).toEqual([team]);
  expect(teamCoverage(canConfigure, meeting)[0]).toMatchObject({
    total: 0,
    color: "gray",
  });
  expect(ids(empty)).toEqual([]);
  expect(ids({ ...canConfigure, closed: true })).toEqual([]);
});
