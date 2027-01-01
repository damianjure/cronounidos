import { expect, it } from "vitest";
import {
  nextTeamStaffing,
  openPostsLine,
  vacancySooner,
} from "../src/lib/home-team";

const TEAM = "team-stream";
const row = (
  meetingId: string,
  status: string | null,
  over: Record<string, unknown> = {},
) =>
  ({
    meetingId,
    teamId: TEAM,
    roleName: "Mezcla",
    priority: "required",
    status,
    ...over,
  }) as never;
const meetings = [{ id: "m1" }, { id: "m2" }, { id: "m3" }];

it("skips a next meeting where the team has no required post and shows the first with a vacancy", () => {
  const found = nextTeamStaffing(
    [row("m2", "confirmed"), row("m3", null)],
    TEAM,
    meetings,
  );
  expect(found?.meetingId).toBe("m3");
  expect(found?.staffing.missing).toEqual(["Mezcla"]);
});

it("takes the first meeting that lacks something even when the next one is covered", () => {
  const found = nextTeamStaffing(
    [row("m1", "confirmed"), row("m2", "pending")],
    TEAM,
    meetings,
  );
  expect(found?.meetingId).toBe("m2");
});

it("stays on the next meeting when everything is covered, as before", () => {
  const found = nextTeamStaffing(
    [row("m1", "confirmed"), row("m2", "confirmed")],
    TEAM,
    meetings,
  );
  expect(found?.meetingId).toBe("m1");
  expect(found?.staffing.missing).toEqual([]);
});

it("a post with nobody goes before one that waits for an answer in a nearer meeting", () => {
  const later = [{ id: "m4" }, { id: "m5" }, { id: "m6" }];
  const rows = [
    row("m1", "confirmed"),
    row("m2", "pending"), // waiting: the person answers, not the Responsable
    row("m5", "unavailable"),
    row("m6", null),
  ];
  expect(nextTeamStaffing(rows, TEAM, meetings, later)?.meetingId).toBe("m5");
  // With no vacancy anywhere, the nearest one that waits, as before.
  expect(
    nextTeamStaffing(rows.slice(0, 2), TEAM, meetings, later)?.meetingId,
  ).toBe("m2");
  // One that only waits and is further on does not take the next meeting's place.
  expect(
    nextTeamStaffing(
      [row("m1", "confirmed"), row("m4", "pending")],
      TEAM,
      meetings,
      later,
    )?.meetingId,
  ).toBe("m1");
});

it("is null when the team has no required post in any of them, or there are no meetings", () => {
  expect(
    nextTeamStaffing(
      [row("m1", null, { priority: "optional" })],
      TEAM,
      meetings,
    ),
  ).toBeNull();
  expect(nextTeamStaffing([row("m2", null)], TEAM, [])).toBeNull();
});

it("tells a post with nobody from one that waits for an answer", () => {
  const { staffing } = nextTeamStaffing(
    [
      row("m1", null, { roleName: "Bajo" }),
      row("m1", "unavailable", { roleName: "Teclado" }),
      row("m1", "pending", { roleName: "Voz 1" }),
      row("m1", "unsure", { roleName: "Voz 2" }),
      row("m1", "confirmed", { roleName: "Batería" }),
    ],
    TEAM,
    meetings,
  )!;
  expect(openPostsLine(staffing)).toBe(
    "Sin nadie: Bajo y Teclado · Sin responder: Voz 1 y Voz 2",
  );
  expect(openPostsLine({ vacant: [], waiting: ["Voz 1"] })).toBe(
    "Sin responder: Voz 1",
  );
  expect(openPostsLine({ vacant: [], waiting: [] })).toBe("Puestos cubiertos");
});

it("the team's vacancy goes first only when its meeting is before the draft's", () => {
  const vacant = { vacant: ["Batería"] };
  expect(vacancySooner(vacant, "2027-01-02", "2027-02-21")).toBe(true);
  expect(vacancySooner(vacant, "2027-02-21", "2027-02-21")).toBe(false);
  expect(vacancySooner(vacant, "2027-03-07", "2027-02-21")).toBe(false);
  // Waiting for an answer is not a vacancy.
  expect(vacancySooner({ vacant: [] }, "2027-01-02", "2027-02-21")).toBe(false);
  expect(vacancySooner(null, "2027-01-02", "2027-02-21")).toBe(false);
  expect(vacancySooner(vacant, undefined, "2027-02-21")).toBe(false);
});
