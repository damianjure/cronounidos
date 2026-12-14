import { describe, expect, it } from "vitest";
import {
  areaChip,
  areasReady,
  withTeamMarks,
  meetingAreas,
  firstName,
  meetingPill,
  nextPendingArea,
} from "../src/lib/home-admin";

const area = (
  over: Partial<{
    teamId: string;
    name: string;
    state: "pending" | "ready" | "not_involved";
    required: number;
    requiredDone: number;
  }> = {},
) => ({
  teamId: "11111111-1111-4111-8111-111111111111",
  name: "Anfitriones",
  state: "pending" as const,
  required: 3,
  requiredDone: 0,
  ...over,
});

describe("firstName", () => {
  it.each([
    ["Ana Pérez", "Ana"],
    ["  Ana  ", "Ana"],
    ["Ana", "Ana"],
  ])("%j greets as %j", (name, first) => {
    expect(firstName(name)).toBe(first);
  });
  it.each([null, undefined, "", "   ", "Nueva cuenta"])(
    "%j has no name to greet",
    (name) => {
      expect(firstName(name)).toBeNull();
    },
  );
});

describe("meetingPill", () => {
  it("says a draft is not published yet", () => {
    expect(meetingPill({ status: "draft", live: false })).toBe(
      "Borrador · sin publicar",
    );
  });
  it("keeps published and in-progress labels", () => {
    expect(meetingPill({ status: "published", live: false })).toBe("Publicado");
    expect(meetingPill({ status: "published", live: true })).toBe("En curso");
  });
});

describe("meetingAreas", () => {
  const areas = [
    area({ teamId: "a", required: 0 }),
    area({ teamId: "b", required: 0 }),
    area({ teamId: "c", required: 1 }),
    area({ teamId: "d", required: 0, state: "ready" }),
    area({ teamId: "e", required: 0 }),
  ];
  const ids = (chosen: string[], posts: string[]) =>
    meetingAreas(areas, chosen, posts).map((a) => a.teamId);
  it("counts the chosen teams plus those with posts, tasks or ready", () => {
    expect(ids(["a"], ["b"])).toEqual(["a", "b", "c", "d"]);
  });
  it("keeps every team when none was chosen", () => {
    expect(ids([], ["b"])).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("areasReady", () => {
  it("counts ready areas out of the ones that take part", () => {
    expect(
      areasReady([
        area({ state: "ready" }),
        area({ state: "pending" }),
        area({ state: "not_involved" }),
      ]),
    ).toEqual({ ready: 1, total: 2 });
  });
  it("is 0 of 0 when nothing takes part", () => {
    expect(areasReady([area({ state: "not_involved" })])).toEqual({
      ready: 0,
      total: 0,
    });
  });
});

describe("areaChip", () => {
  it("shows done over required tasks", () => {
    expect(areaChip(area())).toBe("Anfitriones · 0/3");
    expect(areaChip(area({ requiredDone: 3, state: "ready" }))).toBe(
      "Anfitriones · 3/3",
    );
  });
  it("shows only the name when there are no required tasks", () => {
    const chip = areaChip(area({ required: 0, requiredDone: 0 }));
    expect(chip).toBe("Anfitriones");
    expect(chip).not.toContain("Sin tareas necesarias");
  });
  it("keeps only the name for an area that does not take part", () => {
    // «No interviene» sits at the end of the row, like the other states.
    expect(areaChip(area({ state: "not_involved" }))).toBe("Anfitriones");
  });
});

describe("nextPendingArea", () => {
  it("returns the first pending area", () => {
    const second = area({ teamId: "22222222-2222-4222-8222-222222222222" });
    expect(
      nextPendingArea([area({ state: "ready" }), second, area()])?.teamId,
    ).toBe(second.teamId);
  });
  it("is undefined when none is pending", () => {
    expect(nextPendingArea([area({ state: "ready" })])).toBeUndefined();
  });
});

describe("withTeamMarks", () => {
  const areas = [
    area({ teamId: "a" }),
    area({ teamId: "b", state: "ready" }),
    area({ teamId: "c", state: "not_involved" }),
    area({ teamId: "d" }),
  ];
  it("counts as ready the team its Responsable marked", () => {
    const merged = withTeamMarks(areas, [
      { teamId: "a", state: "ready" },
      { teamId: "c", state: "ready" },
      { teamId: "d", state: "building" },
    ]);
    expect(merged.map((a) => a.state)).toEqual([
      "ready",
      "ready",
      "not_involved",
      "pending",
    ]);
    expect(areasReady(merged)).toEqual({ ready: 2, total: 3 });
  });
  it("without the marks keeps the states as they came", () => {
    expect(withTeamMarks(areas, null)).toEqual(areas);
  });
});
