import { describe, expect, it } from "vitest";
import { missingItems, missingHeading } from "@/lib/meeting-missing";
import { backTo, originQuery } from "@/lib/back-to";

const post = (
  id: string,
  role: string,
  priority: "critical" | "required" | "optional",
  assignment: { status: string; personName: string } | null,
  index = 1,
) => ({ id, role, priority, index, assignment });
const view = {
  meetingId: "m",
  teams: [
    {
      id: "t1",
      name: "Música",
      positions: [
        post("p2", "Voz", "required", null, 2),
        post("p4", "Voz", "required", { status: "confirmed", personName: "A" }),
        post("p3", "Piano", "optional", null),
      ],
    },
    {
      id: "t2",
      name: "Multimedia",
      positions: [post("p1", "Cámara", "critical", null)],
    },
  ],
} as never;
const tasks = [
  {
    id: "k1",
    title: "Enviar la letra",
    team_id: "t1",
    due_date: null,
    required: true,
    done: false,
  },
  {
    id: "k2",
    title: "Hecha",
    team_id: "t1",
    due_date: null,
    required: true,
    done: true,
  },
];
const read = { meetingId: "m", view, tasks, today: "2026-12-13" };

describe("lo que falta", () => {
  it("lists open posts (critical first) and then required tasks, each linked", () => {
    const items = missingItems({ ...read, volver: "inicio" });
    expect(items.map((i) => [i.title, i.detail, i.critical])).toEqual([
      ["Cámara sin cubrir", "Multimedia", true],
      ["Voz 2 sin asignar", "Música", false],
      ["Enviar la letra", "Tarea de Música", false],
    ]);
    expect(items[0].href).toBe(
      "/cronograma/m/personas?estado=vacant&volver=inicio#puesto-p1",
    );
    expect(items[2].href).toBe(
      "/mi-area?area=t1&meeting=m&volver=inicio#tarea-k1",
    );
  });

  it("names who has not answered or cannot", () => {
    const items = missingItems({
      ...read,
      tasks: [],
      volver: "reunion",
      view: {
        meetingId: "m",
        teams: [
          {
            id: "t1",
            name: "Música",
            positions: [
              post("a", "Bajo", "required", {
                status: "pending",
                personName: "Ana",
              }),
              post("b", "Voz", "required", {
                status: "unavailable",
                personName: "Leo",
              }),
            ],
          },
        ],
      } as never,
    });
    expect(items.map((i) => [i.title, i.detail])).toEqual([
      ["Bajo sin confirmar", "Música · Ana"],
      ["Voz sin asignar", "Música · Leo no puede"],
    ]);
  });

  it("names the day", () => {
    expect(missingHeading("2026-12-20")).toBe("Falta para el domingo");
  });

  it("goes back to the meeting, and old origins stay as they were", () => {
    expect(backTo("reunion", undefined, "m")).toEqual({
      href: "/cronograma/m",
      label: "Reunión",
    });
    expect(originQuery("reunion")).toBe("");
    expect(backTo("inicio").href).toBe("/inicio");
    expect(backTo(undefined, undefined, "m").href).toBe("/cronograma");
  });
});
