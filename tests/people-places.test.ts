import { describe, expect, it } from "vitest";
import {
  leftWithTeam,
  toldHistory,
  type ConfirmationRow,
} from "@/lib/confirmations/model";
import { missingItems } from "@/lib/meeting-missing";
import {
  missingPlaces,
  peoplePlaces,
  placesLine,
  waitingPeople,
} from "@/lib/staffing/people-places";
import type { PositionsBoard } from "@/lib/staffing/board";

type Status = ConfirmationRow["status"];
const post = (
  id: string,
  role: string,
  person: string | null,
  status: Status = "pending",
  priority = "required",
  index = 1,
) => ({
  id,
  role,
  priority,
  index,
  history: [],
  assignment: person && {
    id: `a-${id}`,
    personId: person,
    personName: person,
    status,
    respondedAt: null,
  },
});
const board = (
  positions: ReturnType<typeof post>[],
  blockPeople: object[] = [],
) =>
  ({
    view: { closed: false, teams: [{ id: "t", name: "Música", positions }] },
    blockPeople,
  }) as unknown as PositionsBoard;
const activity = (id: string, person: string, status: Status) => ({
  id,
  personId: person,
  personName: person,
  teamId: "t",
  roleName: "Conducción",
  status,
});
const answer = (id: string, person: string, status: Status, name: string) =>
  ({
    id,
    personId: person,
    personName: person,
    teamName: "Música",
    roleName: "Conducción",
    activity: name,
    status,
    respondedAt: null,
    history: [],
  }) as unknown as ConfirmationRow;

describe("peoplePlaces", () => {
  it("the same assignment read twice is one place, with its answer attached", () => {
    const [person] = peoplePlaces(
      board([post("1", "Voz", "Ana")], [activity("b1", "Ana", "pending")]),
      [
        answer("a-1", "Ana", "pending", "Puesto de la reunión"),
        answer("b1", "Ana", "pending", "Alabanza"),
      ],
    );
    expect(person.places.map((p) => [p.kind, p.title, Boolean(p.row)])).toEqual(
      [
        ["post", "Voz", true],
        ["activity", "Alabanza", true],
      ],
    );
  });

  it("without the staffing board, the answers alone fill the list", () => {
    const people = peoplePlaces(null, [
      answer("x", "Ana", "pending", "Puesto de la reunión"),
      answer("y", "Beto", "confirmed", "Alabanza"),
    ]);
    expect(people.map((p) => p.places[0].title)).toEqual([
      "Conducción",
      "Alabanza",
    ]);
    expect(waitingPeople(people).map((p) => p.id)).toEqual(["Ana"]);
  });

  it("puts whoever holds a critical post first among who has to answer", () => {
    const people = peoplePlaces(
      board([
        post("1", "Voz", "Ana"),
        post("2", "Sonido", "Beto", "unsure", "critical"),
        post("3", "Bajo", "Caro", "confirmed"),
      ]),
      [],
    );
    expect(waitingPeople(people).map((p) => p.id)).toEqual(["Beto", "Ana"]);
  });
});

describe("placesLine", () => {
  const line = (b: PositionsBoard) => placesLine(peoplePlaces(b, [])[0]);
  it("never hides a pending activity behind a confirmed post", () => {
    expect(
      line(
        board(
          [post("1", "Dirección musical", "Ana", "confirmed")],
          [activity("b1", "Ana", "pending")],
        ),
      ),
    ).toBe("Dirección musical ✓ · falta 1 actividad");
  });
  it("counts the activities of whoever has no post", () => {
    const two = [
      activity("b1", "Ana", "pending"),
      activity("b2", "Ana", "confirmed"),
    ];
    expect(line(board([], two))).toBe("Conducción · 2 actividades");
    expect(line(board([], two.slice(0, 1)))).toBe("Conducción");
  });
});

it("missingPlaces: empty and refused posts, numbered only when the role repeats", () => {
  const b = board([
    post("1", "Voz", "Ana", "unavailable", "required", 1),
    post("2", "Voz", "Beto", "confirmed", "required", 2),
    post("3", "Sonido", null, "pending", "critical"),
    post("4", "Coro", null, "pending", "optional"),
    post("5", "Luces", "Caro", "unavailable", "optional"),
  ]);
  expect(
    missingPlaces(b, peoplePlaces(b, [])).map((m) => [m.title, m.personName]),
  ).toEqual([
    ["Sonido", undefined],
    ["Voz #1", "Ana"],
  ]);
});

it("an activity replaced in the draft names who takes it and that it is not published", () => {
  const b = board(
    [],
    [
      {
        ...activity("new", "Lucas", "pending"),
        replaces: [{ id: "old", personName: "Tomás" }],
      },
    ],
  );
  const refused = [answer("old", "Tomás", "unavailable", "Alabanza")];
  expect(missingPlaces(b, peoplePlaces(b, refused))[0]).toMatchObject({
    personName: "Tomás",
    takenBy: "Lucas",
  });
  // Without a draft replacement nothing is claimed.
  const plain = missingPlaces(board([]), peoplePlaces(board([]), refused));
  expect(plain[0].takenBy).toBeUndefined();
});

describe("dejar el equipo no es «no puede»", () => {
  const at = "2026-12-20T10:00:00+00:00";
  const freed = {
    ...answer("a", "Ana", "unavailable", "Lectura"),
    respondedAt: at,
    history: [
      { event: "created", at: "2026-12-01T10:00:00+00:00", status: null },
      { event: "changed", at, status: "unavailable" },
      { event: "removed_from_team", at, status: null },
    ],
  } as unknown as ConfirmationRow;

  it("el historial cuenta la salida y no el cambio automático", () => {
    expect(leftWithTeam(freed)).toBe(true);
    expect(toldHistory(freed).map((e) => e.event)).toEqual([
      "created",
      "removed_from_team",
    ]);
  });

  it("una respuesta posterior vuelve a ser de la persona", () => {
    const later = { ...freed, respondedAt: "2026-12-21T10:00:00+00:00" };
    expect(leftWithTeam(later)).toBe(false);
  });

  it("el puesto liberado dice que dejó el equipo", () => {
    const open = post("p", "Voz", "Ana", "unavailable");
    const view = board([
      { ...open, assignment: { ...open.assignment, leftTeam: true } } as never,
    ]);
    const [person] = peoplePlaces(view, []);
    expect(placesLine(person)).toBe("Voz (dejó el equipo)");
    expect(missingPlaces(view, [person])[0].leftTeam).toBe(true);
    expect(
      missingItems({
        meetingId: "m",
        view: view.view,
        tasks: [],
        today: "2026-12-23",
        volver: "inicio",
      } as never)[0].detail,
    ).toBe("Música · Ana dejó el equipo");
  });
});
