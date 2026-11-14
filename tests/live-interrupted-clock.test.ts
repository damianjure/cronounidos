import { expect, it } from "vitest";
import { liveFocus, liveSnapshot, liveTiming } from "@/lib/live/model";

const base = {
  meetingId: "10000000-0000-4000-8000-000000000001",
  revisionId: "10000000-0000-4000-8000-000000000002",
  title: "Ficticia",
  timezone: "UTC",
  version: 1,
  canOperate: true,
  startedAt: "2026-11-04T10:00:00Z",
  closedAt: null,
  activeBlockId: "10000000-0000-4000-8000-000000000003",
  serverNow: "2026-11-04T10:20:00Z",
  blocks: [
    {
      id: "10000000-0000-4000-8000-000000000003",
      name: "Actividad",
      durationSeconds: 600,
      plannedStart: "2026-11-04T10:00:00Z",
      actualStart: "2026-11-04T10:00:00Z",
      actualEnd: null,
      status: "running",
    },
  ],
};
const at = (iso: string) => Date.parse(iso);

it("R-6: an interrupted live keeps the clock still at the interruption", () => {
  const snapshot = liveSnapshot.parse({
    ...base,
    status: "interrupted",
    interruptedAt: "2026-11-04T10:04:00Z",
  });
  const early = liveFocus(
    snapshot,
    liveTiming(snapshot, at("2026-11-04T10:20:00Z")),
    at("2026-11-04T10:20:00Z"),
  );
  const later = liveFocus(
    snapshot,
    liveTiming(snapshot, at("2026-11-04T10:20:08Z")),
    at("2026-11-04T10:20:08Z"),
  );
  expect(early.active?.elapsedSeconds).toBe(240);
  expect(early.remainingSeconds).toBe(360);
  expect(later.remainingSeconds).toBe(360);
});

it("R-6: a running live still counts with the wall clock", () => {
  const snapshot = liveSnapshot.parse({ ...base, status: "running" });
  const focus = liveFocus(
    snapshot,
    liveTiming(snapshot, at("2026-11-04T10:04:00Z")),
    at("2026-11-04T10:04:00Z"),
  );
  expect(focus.active?.elapsedSeconds).toBe(240);
  expect(snapshot.interruptedAt).toBeNull();
});
