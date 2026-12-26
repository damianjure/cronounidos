import { describe, expect, it } from "vitest";
import {
  answersLabel,
  dayBoard,
  dayChanges,
  keepDraft,
  nextAnswer,
} from "@/lib/availability/day-answers";
import { monthTitle } from "@/lib/availability/calendar";

const none = { can: [], cannot: [], clear: [] };

it("one tap is «puedo», two «no puedo» and three clear the day", () => {
  expect(nextAnswer(undefined)).toBe("yes");
  expect(nextAnswer("yes")).toBe("no");
  expect(nextAnswer("no")).toBeNull();
});

it("sends only what differs from what is saved, never a day of a trip", () => {
  expect(
    dayChanges(
      { a: "yes", b: "no", c: "yes" },
      { a: "yes", b: "yes", c: null, d: "no", e: null, f: "yes" },
      ["f"],
    ),
  ).toEqual({ can: ["b"], cannot: ["d"], clear: ["c"] });
});

it("after a save, only the days the server did not change keep their draft", () => {
  expect(
    keepDraft({ a: "yes" }, { a: "yes", b: "no" }, { a: null, b: "no" }),
  ).toEqual({ a: null });
});

it("the button says what will be sent", () => {
  expect(answersLabel(none, true)).toBeNull();
  expect(
    answersLabel({ can: ["a", "b"], cannot: ["c"], clear: [] }, true),
  ).toBe("Avisar: 2 puedo · 1 no puedo");
  expect(answersLabel({ can: ["a"], cannot: [], clear: ["b"] }, false)).toBe(
    "Avisar: 1 puede · 1 sin avisar",
  );
});

describe("dayBoard", () => {
  const board = dayBoard(
    "2026-12-21",
    ["2027-01-06", "2027-01-10"],
    [
      { starts_on: "2026-12-01", ends_on: "2026-12-06", note: null },
      { starts_on: "2027-01-03", ends_on: "2027-01-03", note: null },
      { starts_on: "2027-01-07", ends_on: "2027-01-11", note: null },
      { starts_on: "2027-01-24", ends_on: "2027-01-24", note: "Médico" },
      { starts_on: "2029-12-16", ends_on: "2029-12-16", note: null },
    ],
  );
  it("adds the answered days that are not Sundays", () => {
    expect(board.days.filter((d) => d.startsWith("2027-01"))).toEqual([
      "2027-01-03",
      "2027-01-06",
      "2027-01-10",
      "2027-01-17",
      "2027-01-24",
      "2027-01-31",
    ]);
  });
  it("a trip decides its days and wins over an earlier «puedo»", () => {
    expect(board.locked).toEqual(["2027-01-10"]);
    expect(board.answers).toMatchObject({
      "2027-01-03": "no",
      "2027-01-06": "yes",
      "2027-01-10": "no",
    });
  });
  it("lists trips, noted days and days too far for the list, not past ones", () => {
    expect(board.listed.map((a) => a.starts_on)).toEqual([
      "2027-01-07",
      "2027-01-24",
      "2029-12-16",
    ]);
  });
});

it("names the month as «Diciembre de 2026», like the rest of the app", () => {
  expect(monthTitle(2026, 12)).toBe("Diciembre de 2026");
});

it("a «puedo» given to a question shows its day and is not something to send", () => {
  // 22/12/2026 is a Tuesday: it only appears because it was answered.
  const board = dayBoard("2026-12-20", [], [], {
    "2026-12-22": "yes",
    "2026-12-01": "yes",
  });
  expect(board.days).toContain("2026-12-22");
  expect(board.told).toEqual({ "2026-12-22": "yes" });
  expect(board.answers).toEqual({});
});
