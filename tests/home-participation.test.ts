import { expect, it } from "vitest";
import {
  participationMeetings,
  upcomingDates,
} from "../src/lib/home-participation";

const row = (
  meeting: string,
  status: "pending" | "confirmed" | "unavailable" | "unsure",
) =>
  ({
    assignment_id: crypto.randomUUID(),
    meeting_id: meeting,
    title: `Reunión ${meeting}`,
    starts_at: `2030-01-0${meeting}T13:00:00Z`,
    ends_at: `2030-01-0${meeting}T15:00:00Z`,
    team: null,
    role: null,
    activity: null,
    status,
  }) as never;
const dateOf = (value: string) => value.slice(0, 10);

it("la reunión ya respondida no encabeza «Por confirmar»", () => {
  const list = participationMeetings(
    [row("1", "confirmed"), row("2", "pending")],
    "2030-01-01",
    dateOf,
  );
  expect(list.map((m) => [m.id, m.pending])).toEqual([
    ["2", true],
    ["1", false],
  ]);
});
it("una reunión con una fila pendiente y otra respondida sigue pendiente", () => {
  const [first] = participationMeetings(
    [row("1", "unavailable"), row("1", "pending")],
    "2030-01-01",
    dateOf,
  );
  expect(first.pending).toBe(true);
});
it("sin nada pendiente ninguna reunión lo está, y se descartan las pasadas", () => {
  const list = participationMeetings(
    [row("1", "confirmed"), row("2", "unavailable")],
    "2030-01-02",
    dateOf,
  );
  expect(list.map((m) => m.id)).toEqual(["2"]);
  expect(list.every((m) => !m.pending)).toBe(true);
});
it("«Aún no lo sé» sigue contando como pendiente en «Por confirmar»", () => {
  const list = participationMeetings(
    [row("1", "confirmed"), row("2", "unsure")],
    "2030-01-01",
    dateOf,
  );
  expect(list.map((m) => [m.id, m.pending])).toEqual([
    ["2", true],
    ["1", false],
  ]);
});

import {
  missingLine,
  steppedDownLine,
  teamStaffing,
} from "../src/lib/home-team";

it("«Te toca»: el estado es el que más espera y el puesto es el que lo tiene", () => {
  const rows = [
    { ...(row("1", "confirmed") as object), role: "Guitarra", team: "Música" },
    { ...(row("1", "unsure") as object), role: "Voz", team: "Música" },
  ] as never;
  const [first] = participationMeetings(rows, "2030-01-01", dateOf);
  expect(first.post).toBe("Voz · Música");
  expect(first.status).toBe("unsure");
});

const m = "10000000-0000-4000-8000-000000000001";
const t = "20000000-0000-4000-8000-000000000001";
const post = (roleName: string, status: string | null, priority = "required") =>
  ({
    meetingId: m,
    teamId: t,
    teamName: "Música",
    roleId: crypto.randomUUID(),
    roleName,
    priority,
    status,
  }) as never;

it("puestos del equipo: cuenta los requeridos confirmados y nombra a los que faltan", () => {
  const rows = [
    post("Teclado", "confirmed"),
    post("Bajo", "pending"),
    post("Voz 2", null),
    post("Extra", null, "optional"),
  ];
  expect(teamStaffing(rows, t, m)).toEqual({
    confirmed: 1,
    total: 3,
    missing: ["Bajo", "Voz 2"],
    vacant: ["Voz 2"],
    waiting: ["Bajo"],
  });
  expect(teamStaffing(rows, crypto.randomUUID(), m)).toBeNull();
});

it("«Faltan Bajo y Voz 2»: singular, plural y recorte", () => {
  expect(missingLine([])).toBe("Puestos cubiertos");
  expect(missingLine(["Bajo"])).toBe("Falta Bajo");
  expect(missingLine(["Bajo", "Voz 2"])).toBe("Faltan Bajo y Voz 2");
  expect(missingLine(["A", "B", "C", "D", "E"])).toBe("Faltan A, B, C y 2 más");
});

it("«Tus próximas fechas» va por fecha y no pierde la confirmada más cercana", () => {
  const list = participationMeetings(
    [
      row("1", "confirmed"),
      row("2", "pending"),
      row("3", "pending"),
      row("4", "pending"),
    ],
    "2030-01-01",
    dateOf,
  );
  // The card shows meeting 2, the first one waiting.
  expect(upcomingDates(list, "2", 3).map((m) => m.id)).toEqual(["1", "3", "4"]);
});
it("una confirmada lejana no desordena la lista y entra en lugar de la última", () => {
  const list = participationMeetings(
    [
      row("1", "pending"),
      row("2", "pending"),
      row("3", "pending"),
      row("4", "confirmed"),
    ],
    "2030-01-01",
    dateOf,
  );
  expect(upcomingDates(list, undefined, 3).map((m) => m.id)).toEqual([
    "1",
    "2",
    "4",
  ]);
});

it("«Ana se bajó de Bajo»: nadie, uno, varios y recorte", () => {
  const s = (n: number) => ({ personName: `P${n}`, roleName: `R${n}` });
  expect(steppedDownLine([])).toBeNull();
  expect(steppedDownLine([s(1)])).toBe("P1 se bajó de R1");
  expect(steppedDownLine([s(1), s(2)])).toBe("Se bajaron: P1 (R1), P2 (R2)");
  // Taken out of the team: nobody says they stepped down.
  const left = { ...s(1), leftTeam: true };
  expect(steppedDownLine([left])).toBe("P1 dejó el equipo (R1)");
  expect(steppedDownLine([left, s(2)])).toBe(
    "Se bajaron: P1 (R1, dejó el equipo), P2 (R2)",
  );
  expect(steppedDownLine([s(1), s(2), s(3), s(4), s(5)])).toBe(
    "Se bajaron: P1 (R1), P2 (R2), P3 (R3) y 2 más",
  );
});

it("«Te toca» toma la hora del turno propio, el más temprano entre sus actividades", () => {
  const at = (hour: string) => ({
    ...(row("1", "confirmed") as object),
    activity_starts_at: `2030-01-01T${hour}:00Z`,
  });
  const [first] = participationMeetings(
    [at("14:30"), at("13:45")] as never,
    "2030-01-01",
    dateOf,
  );
  expect(first.turnStartsAt).toBe("2030-01-01T13:45:00Z");
  // The meeting's own start stays the one that sorts and names the day.
  expect(first.startsAt).toBe("2030-01-01T13:00:00Z");
});
it("sin hora de actividad no hay hora de turno", () => {
  const [first] = participationMeetings(
    [row("1", "confirmed")],
    "2030-01-01",
    dateOf,
  );
  expect(first.turnStartsAt).toBeNull();
});
