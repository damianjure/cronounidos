import { describe, expect, it } from "vitest";
import {
  durationLabel,
  meetingDayLabel,
  summarizeMeetings,
  upperFirst,
} from "../src/lib/agenda/public-summary";
import type { PublicRow } from "../src/components/public-agenda";

const TZ = "America/Argentina/Buenos_Aires";
const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";
const row = (
  meeting: string,
  startsAt: string,
  minutes: number,
  order: number,
  activity = "Actividad",
): PublicRow => ({
  meeting_id: meeting,
  activity,
  starts_at: startsAt,
  duration_seconds: minutes * 60,
  timezone: TZ,
  sort_order: order,
});
// Sunday 8 Nov 2026 10:00 in Buenos Aires.
const SUN8 = "2026-11-08T13:00:00.000Z";
const SUN8_11 = "2026-11-08T14:00:00.000Z";
const SUN15 = "2026-11-15T13:00:00.000Z";
const before = Date.parse("2026-11-05T12:00:00.000Z");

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

describe("summarizeMeetings", () => {
  const rows = [
    row(A, SUN8, 60, 0, "Alabanza"),
    row(A, SUN8_11, 60, 1, "Mensaje"),
    row(B, SUN15, 90, 0, "Alabanza"),
  ];

  it("takes the first meeting as next and the rest as later", () => {
    const { next, later } = summarizeMeetings(rows, new Set(), before);
    expect(next?.id).toBe(A);
    expect(next?.startsAt).toBe(SUN8);
    expect(next?.durationSeconds).toBe(7200);
    expect(later.map((m) => m.id)).toEqual([B]);
    expect(later[0].durationSeconds).toBe(5400);
  });

  it("skips a meeting that already ended", () => {
    const afterA = Date.parse("2026-11-08T16:00:00.000Z");
    const { next, later } = summarizeMeetings(rows, new Set(), afterA);
    expect(next?.id).toBe(B);
    expect(later).toEqual([]);
  });

  it("keeps a meeting that is running as next and names the running activity", () => {
    const during = Date.parse("2026-11-08T14:30:00.000Z");
    const { next } = summarizeMeetings(rows, new Set([`${A}:1`]), during);
    expect(next?.id).toBe(A);
    expect(next?.running).toBe("Mensaje");
  });

  it("has no next meeting when there are no rows", () => {
    expect(summarizeMeetings([], new Set(), before)).toEqual({
      next: null,
      later: [],
    });
  });
});
