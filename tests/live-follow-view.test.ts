import { expect, it } from "vitest";
import { integranteView, songsSummary } from "@/lib/live/now-next";
import { liveSnapshot } from "@/lib/live/model";

const uid = (n: number) =>
  `60000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const base = {
  meetingId: uid(1),
  title: "Domingo 22",
  revisionId: uid(2),
  timezone: "America/Argentina/Buenos_Aires",
  version: 3,
  canOperate: false,
  startedAt: "2099-11-01T13:00:00Z",
  closedAt: null as string | null,
  serverNow: "2099-11-01T13:05:00Z",
};
const block = (
  n: number,
  name: string,
  status: string,
  start: string,
  extra = {},
) => ({
  id: uid(n),
  name,
  durationSeconds: 600,
  plannedStart: start,
  actualStart: status === "pending" ? null : start,
  actualEnd: status === "finished" ? start : null,
  status,
  ...extra,
});
const snap = (over = {}) =>
  liveSnapshot.parse({
    ...base,
    status: "running",
    activeBlockId: uid(10),
    blocks: [
      block(10, "Bienvenida", "running", "2099-11-01T13:00:00Z"),
      block(11, "Alabanza", "pending", "2099-11-01T13:10:00Z", {
        people: [{ name: "Luis Pérez", team: "Música", role: "Guitarra" }],
      }),
      block(12, "Mensaje", "pending", "2099-11-01T13:20:00Z"),
    ],
    ...over,
  });
const me = { blockIds: [uid(11)], fullName: "Luis Pérez" };

it("says what is on now and how many minutes are left", () => {
  const view = integranteView(snap(), me);
  expect(view.now).toEqual({
    name: "Bienvenida",
    teams: [],
    startedAt: Date.parse("2099-11-01T13:00:00Z"),
    remainingMinutes: 5,
    overtime: false,
    mine: false,
    role: null,
    notes: [],
    teamNotes: [],
  });
});
it("marks «Te toca» with the person's own role and minutes to go", () => {
  const { turn } = integranteView(snap(), me);
  expect(turn).toMatchObject({
    name: "Alabanza",
    role: "Guitarra",
    inMinutes: 5,
  });
});
it("has no «Te toca» when nothing pending is theirs", () => {
  expect(
    integranteView(snap(), { blockIds: [], fullName: null }).turn,
  ).toBeNull();
});
it("lists the whole program, flagging the current activity and theirs", () => {
  const rows = integranteView(snap(), me).program;
  expect(rows.map((r) => [r.name, r.current, r.mine])).toEqual([
    ["Bienvenida", true, false],
    ["Alabanza", false, true],
    ["Mensaje", false, false],
  ]);
});
it("a closed meeting is a closing message, never a turn or an error", () => {
  const closed = snap({
    status: "finished",
    activeBlockId: null,
    closedAt: "2099-11-01T14:14:00Z",
    blocks: snap().blocks.map((b) => ({
      ...b,
      status: "finished",
      actualStart: b.plannedStart,
      actualEnd: b.plannedStart,
    })),
  });
  const view = integranteView(closed, me);
  expect(view.status).toBe("finished");
  expect(view.turn).toBeNull();
  expect(view.closedAt).toBe("2099-11-01T14:14:00Z");
});
it("summarises the songs of their turn", () => {
  expect(
    songsSummary(["Camino abierto", "Tu paz", "Aquí estoy", "Digno es"]),
  ).toBe("4 canciones · primera: Camino abierto");
  expect(songsSummary(["Tu paz"])).toBe("1 canción · primera: Tu paz");
  expect(songsSummary([])).toBeNull();
});
it("shows the person's own note on their turn, never on someone else's", () => {
  const withNote = {
    ...me,
    personalNotes: { [uid(11)]: "Iniciar la transmisión a las 09:50" },
  };
  expect(integranteView(snap(), withNote).turn?.notes).toEqual([
    {
      key: "personal-0",
      label: "Tu nota",
      text: "Iniciar la transmisión a las 09:50",
    },
  ]);
  // A note on an activity that is not theirs is ignored; no note, no row.
  expect(integranteView(snap(), me).turn?.notes).toEqual([]);
  expect(
    integranteView(snap(), {
      blockIds: [],
      fullName: null,
      personalNotes: { [uid(12)]: "otra" },
    }).turn,
  ).toBeNull();
});
it("a note on a meeting post goes with the person's turn, once", () => {
  const view = integranteView(snap(), {
    ...me,
    postNotes: ["Llegá 15 minutos antes", "Llegá 15 minutos antes"],
  });
  expect(view.turn?.notes.map((n) => [n.label, n.text])).toEqual([
    ["Tu nota", "Llegá 15 minutos antes"],
  ]);
  // Not on activities that are not theirs.
  expect(view.now?.notes).toEqual([]);
});
