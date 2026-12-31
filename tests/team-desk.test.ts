import { describe, expect, it, vi } from "vitest";
import {
  bandBlocks,
  nextDates,
  ownFirst,
  timesLabel,
  whoRows,
  remindable,
  teamSentence,
  whoCan,
} from "../src/lib/team-desk";
import { loadTeamDesk } from "../src/lib/team-desk-load";
import type { DeskBlock } from "../src/lib/meeting-desk";

vi.mock("server-only", () => ({}));

const block = (
  id: string,
  name: string,
  start: string,
  teams: string[] = [],
): DeskBlock => ({
  id,
  name,
  start,
  seconds: 600,
  free: false,
  teams,
  mine: true,
  people: [],
  songs: [],
});
const program = [
  block("1", "Prueba", "10:00", ["Sonido"]),
  block("2", "Alabanza", "10:10", ["Sonido", "Música"]),
  block("3", "Adoración", "10:20", ["Música"]),
  block("4", "Mensaje", "10:30"),
  block("5", "Cierre", "10:40", ["Música"]),
];

describe("the programme band of a team", () => {
  it("keeps the colour of the team's own activities only", () => {
    const band = bandBlocks(program, "Música");
    expect(band.map((b) => b.teams)).toEqual([
      [],
      ["Música"],
      ["Música"],
      [],
      ["Música"],
    ]);
    expect(band.map((b) => b.free)).toEqual([true, false, false, true, false]);
    expect(band.some((b) => b.mine)).toBe(false);
  });

  it("says when the team takes part", () => {
    expect(teamSentence(program.slice(0, 4), "Música", "10:40", true)).toBe(
      "Tu equipo está en Alabanza y Adoración, de 10:10 a 10:30.",
    );
    expect(teamSentence(program, "Música", "10:50", false)).toBe(
      "Música está en Alabanza (10:10), Adoración (10:20) y Cierre (10:40).",
    );
    // Programa is called «Coordinación» on its screen.
    expect(
      teamSentence(program, "Multimedia", "10:50", false, "Coordinación"),
    ).toBe("Coordinación no tiene actividades en este programa.");
    expect(teamSentence(program, "Multimedia", "10:50", true)).toBe(
      "Tu equipo no tiene actividades en este programa.",
    );
    expect(teamSentence([program[4]], "Música", null, true)).toBe(
      "Tu equipo está en Cierre, desde las 10:40.",
    );
  });
});

describe("who can on the next dates", () => {
  const people = [
    { person_id: "a", name: "Ana Paz" },
    { person_id: "b", name: "Beto Sol" },
    { person_id: "c", name: "Ana Ríos" },
    // A second function of the same person is not a second row.
    { person_id: "a", name: "Ana Paz" },
  ];
  const board = whoCan({
    dates: ["2027-01-10", "2027-01-17"],
    people,
    answers: [
      { person_id: "a", date: "2027-01-10", answer: "can" },
      { person_id: "a", date: "2027-01-17", answer: "pending" },
      { person_id: "b", date: "2027-01-10", answer: "cannot" },
    ],
    offered: [{ person_id: "b", day: "2027-01-17" }],
    absences: [
      { person_id: "c", starts_on: "2027-01-09", ends_on: "2027-01-11" },
    ],
    times: new Map([["a", 2]]),
  });

  it("never turns somebody who was not asked into a «no puede»", () => {
    expect(board.people.map((p) => [p.id, p.cells])).toEqual([
      ["a", ["yes", "pending"]],
      ["c", ["no", "none"]],
      ["b", ["no", "yes"]],
    ]);
  });

  it("uses the first name unless two people share it", () => {
    expect(board.people.map((p) => p.name)).toEqual([
      "Ana Paz",
      "Ana Ríos",
      "Beto",
    ]);
  });

  it("counts the times served, and says nothing when they were not read", () => {
    expect(board.people.map((p) => p.times)).toEqual([2, 0, 0]);
    expect(
      whoCan({
        dates: [],
        people,
        answers: [],
        offered: [],
        absences: [],
        times: null,
      }).people.map((p) => p.times),
    ).toEqual([null, null, null]);
  });

  it("takes the next two dates after the chosen meeting", () => {
    expect(
      nextDates(["2027-01-17", "2027-01-03", "2027-01-10"], "2027-01-03"),
    ).toEqual(["2027-01-10", "2027-01-17"]);
    // With nothing ahead, the Sundays the availability page offers.
    expect(nextDates([], "2027-01-03")).toEqual(["2027-01-10", "2027-01-17"]);
  });
});

it("shows whoever was asked first and keeps the rest", () => {
  const person = (
    id: string,
    ...cells: ("yes" | "no" | "pending" | "none")[]
  ) => ({
    id,
    name: id,
    times: 0,
    cells,
  });
  const { asked, unasked } = whoRows([
    person("a", "none", "none"),
    person("b", "pending", "none"),
    person("c", "none", "no"),
    person("d", "yes", "pending"),
  ]);
  expect(asked.map((p) => p.id)).toEqual(["c", "d", "b"]);
  expect(unasked.map((p) => p.id)).toEqual(["a"]);
});

it("says how many times only from one up", () => {
  expect([null, 0, 1, 2].map(timesLabel)).toEqual([
    null,
    null,
    "1 vez este mes",
    "2 veces este mes",
  ]);
});

it("puts the activities of the team first and opens those with text", () => {
  const items = [
    { key: "1", hasText: true },
    { key: "2", hasText: false },
    { key: "3", hasText: true },
    { key: "4", hasText: true },
  ];
  const sorted = ownFirst(items, program, "Música");
  expect(sorted.map((i) => [i.key, i.open])).toEqual([
    ["2", false],
    ["3", true],
    ["1", false],
    ["4", false],
  ]);
  // Without the programme the list stays as it was.
  expect(ownFirst(items, [], "Música").map((i) => i.key)).toEqual([
    "1",
    "2",
    "3",
    "4",
  ]);
});

it("reminds only who still can answer on their own", () => {
  const row = {
    date: "2027-01-10",
    answer: "pending",
    assigned: false,
    has_account: true,
  };
  expect(
    remindable(
      [
        { ...row, person_id: "a" },
        { ...row, person_id: "a", date: "2027-01-17" },
        { ...row, person_id: "b", answer: "can" },
        { ...row, person_id: "c", assigned: true },
        { ...row, person_id: "d", has_account: false },
        { ...row, person_id: "e", date: "2027-01-24" },
      ],
      new Set(["2027-01-24"]),
    ),
  ).toEqual({ dates: ["2027-01-10", "2027-01-17"], count: 1 });
  expect(remindable([], new Set())).toBeNull();
});

describe("reading the table of a team", () => {
  const team = "10000000-0000-4000-8000-000000000001";
  const query = (result: { data: unknown; error: unknown }) => {
    const chain: Record<string, unknown> = {};
    for (const k of [
      "select",
      "eq",
      "gt",
      "gte",
      "lt",
      "in",
      "is",
      "neq",
      "order",
      "range",
      "limit",
    ])
      chain[k] = () => chain;
    chain.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve(result).then(ok);
    return chain;
  };
  const access = (
    askable: unknown,
    availability: unknown,
    assigns: boolean | null = true,
  ) => {
    const rpc = vi.fn((name: string) => {
      const data =
        name === "list_askable_teams"
          ? askable
          : name === "team_availability"
            ? availability
            : name === "has_permission"
              ? assigns
              : name === "team_askable_people"
                ? [{ person_id: team, name: "Ana Paz" }]
                : [];
      return query(
        data === null
          ? { data: null, error: { code: "XX000", message: "boom" } }
          : { data, error: null },
      );
    });
    return {
      orgId: "org",
      client: { rpc, from: () => query({ data: [], error: null }) },
    } as unknown as Parameters<typeof loadTeamDesk>[0];
  };

  it("gives nothing to whoever cannot ask that team", async () => {
    const a = access([], []);
    expect(await loadTeamDesk(a, team, "2027-01-03")).toBeNull();
    expect(a.client.rpc).toHaveBeenCalledTimes(1);
  });

  const failed = { who: "failed", remind: null };

  it("says it failed when the list of teams could not be read", async () => {
    expect(await loadTeamDesk(access(null, []), team, "2027-01-03")).toEqual(
      failed,
    );
  });

  it("says it failed when the list of teams came back unreadable", async () => {
    const a = access([{ id: team }], []);
    expect(await loadTeamDesk(a, team, "2027-01-03")).toEqual(failed);
  });

  it("says a read failed instead of an empty team", async () => {
    const a = access([{ teamId: team, name: "Música" }], null);
    expect(await loadTeamDesk(a, team, "2027-01-03")).toEqual({
      who: "failed",
      remind: null,
    });
  });

  it("leaves rehearsals out of the dates ahead", async () => {
    const a = access([{ teamId: team, name: "Música" }], []);
    const filters: unknown[][] = [];
    const from = a.client.from.bind(a.client);
    a.client.from = ((table: string) => {
      const chain = from(table) as unknown as Record<string, unknown>;
      chain.is = (...args: unknown[]) => {
        filters.push([table, ...args]);
        return chain;
      };
      return chain;
    }) as unknown as typeof a.client.from;
    await loadTeamDesk(a, team, "2027-01-03");
    expect(filters).toContainEqual(["meetings", "owner_team_id", null]);
  });

  // Whoever may ask but not assign reads no assignments: an empty answer
  // there is not «nobody served».
  it.each([
    ["may assign", true, 0],
    ["may not assign", false, null],
    ["could not be asked whether they assign", null, null],
  ])("counts the times only when the reader %s", async (_, assigns, times) => {
    const a = access([{ teamId: team, name: "Música" }], [], assigns);
    const read = await loadTeamDesk(a, team, "2027-01-03");
    expect(read?.who).toMatchObject({ people: [{ times }] });
  });
});
