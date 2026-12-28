import { describe, expect, it } from "vitest";
import {
  durationLabel,
  meetingDayLabel,
  meetingDateKey,
  meetingWhen,
  upperFirst,
} from "../src/lib/agenda/public-summary";

const TZ = "America/Argentina/Buenos_Aires";
// Sunday 8 Nov 2026 10:00 in Buenos Aires.
const SUN8 = "2026-11-08T13:00:00.000Z";

describe("durationLabel", () => {
  it.each([
    [7200, "2 h"],
    [5400, "1 h 30 min"],
    [2700, "45 min"],
    [60, "1 min"],
  ])("%i seconds is %s", (seconds, label) => {
    expect(durationLabel(seconds)).toBe(label);
  });
});

describe("upperFirst", () => {
  it("capitalizes only the first letter, never the «de»", () => {
    expect(upperFirst(meetingDayLabel(SUN8, TZ))).toBe(
      "Domingo 8 de noviembre",
    );
    expect(upperFirst("")).toBe("");
  });
});

describe("meetingDayLabel", () => {
  it("names the weekday, day and month in the meeting's own time zone", () => {
    expect(meetingDayLabel(SUN8, TZ)).toBe("domingo 8 de noviembre");
    // 01:00 UTC on the 9th is still the 8th in Buenos Aires.
    expect(meetingDayLabel("2026-11-09T01:00:00.000Z", TZ)).toBe(
      "domingo 8 de noviembre",
    );
  });
});

it("takes the tile day in the meeting's own time zone", () => {
  // 01:30 UTC is still the previous evening in Buenos Aires.
  expect(meetingDateKey("2026-11-30T01:30:00Z", TZ)).toBe("2026-11-29");
});

it("names a meeting outside the app by its day and time", () => {
  expect(meetingWhen(SUN8, TZ)).toBe("Domingo 8 de noviembre, 10:00");
});
