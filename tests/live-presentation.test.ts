import { expect, it } from "vitest";
import {
  rhythmLabel,
  startOffsetLabel,
  closingOffsetLabel,
  substituteCandidates,
  otherDayStartWarning,
} from "@/lib/live/presentation";
import { liveFocus, liveSnapshot, liveTiming } from "@/lib/live/model";
const initial = liveSnapshot.parse({
  meetingId: "10000000-0000-4000-8000-000000000001",
  revisionId: "10000000-0000-4000-8000-000000000002",
  title: "Ficticia",
  timezone: "UTC",
  version: 1,
  status: "running",
  canOperate: true,
  startedAt: "2026-11-04T10:00:00Z",
  closedAt: null,
  activeBlockId: "10000000-0000-4000-8000-000000000003",
  serverNow: "2026-11-04T10:12:00Z",
  blocks: [
    {
      id: "10000000-0000-4000-8000-000000000003",
      name: "Actividad",
      durationSeconds: 600,
      plannedStart: "2026-11-04T10:09:00Z",
      actualStart: "2026-11-04T10:00:00Z",
      actualEnd: null,
      status: "running",
    },
  ],
});
it("gives overtime precedence over the earlier start", () => {
  const now = Date.parse(initial.serverNow);
  expect(rhythmLabel(liveFocus(initial, liveTiming(initial, now), now))).toBe(
    "Pasado 2 min",
  );
});
it.each([
  [0, "En hora"],
  [-540, "9 min adelantado"],
  [120, "2 min demorado"],
  [50000, "Programada para otro día"],
])("labels start offset %s without signed jargon", (seconds, label) => {
  expect(startOffsetLabel(Number(seconds))).toBe(label);
});
it("does not call free time overtime", () => {
  const snapshot = {
    ...initial,
    blocks: initial.blocks.map((b) => ({ ...b, kind: "free" as const })),
  };
  const now = Date.parse(snapshot.serverNow);
  expect(
    rhythmLabel(liveFocus(snapshot, liveTiming(snapshot, now), now)),
  ).toBeNull();
});

it("does not call a much earlier closure a meeting planned for another day", () => {
  expect(closingOffsetLabel(-13 * 3600)).toBe("13 h adelantado");
});

it("does not report hundreds of hours when the meeting was planned for another day", () => {
  expect(closingOffsetLabel(394 * 3600 + 36 * 60)).toBe(
    "Planificada para otro día",
  );
  expect(closingOffsetLabel(-30 * 3600)).toBe("Planificada para otro día");
  expect(closingOffsetLabel(23 * 3600)).toBe("23 h demorado");
});

it("does not repeat the current substitute in the list of candidates", () => {
  const list = [
    { userId: "a", name: "Ana Ficticia" },
    { userId: "b", name: "Beto Ficticio" },
    { userId: "c", name: null },
  ];
  expect(
    substituteCandidates(list, "Ana Ficticia").map((c) => c.userId),
  ).toEqual(["b"]);
  expect(substituteCandidates(list, null).map((c) => c.userId)).toEqual([
    "a",
    "b",
  ]);
});

const zone = "America/Argentina/Buenos_Aires";
it("warns before starting a meeting planned for another day", () => {
  const text = otherDayStartWarning(
    "2026-12-06T13:00:00Z",
    Date.parse("2026-12-03T15:00:00Z"),
    zone,
  );
  expect(text).toBe(
    "Esta reunión es del domingo 6 de diciembre, no de hoy. Una vez iniciada no se puede volver atrás.",
  );
});

it("says nothing on the meeting's own day, judged in the church's time zone", () => {
  // 01:00 UTC on the 7th is still the 6th at 22:00 in Buenos Aires.
  expect(
    otherDayStartWarning(
      "2026-12-06T13:00:00Z",
      Date.parse("2026-12-07T01:00:00Z"),
      zone,
    ),
  ).toBeNull();
  expect(otherDayStartWarning(undefined, Date.now(), zone)).toBeNull();
});
