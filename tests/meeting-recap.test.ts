import { describe, expect, it } from "vitest";
import { liveSnapshot } from "@/lib/live/model";
import {
  bigDuration,
  meetingRecap,
  overLabel,
  recapHeading,
} from "@/lib/live/recap";

const id = (n: number) => `10000000-0000-4000-8000-00000000000${n}`;
const block = (
  n: number,
  name: string,
  plan: number,
  start: string,
  end: string | null,
  extra = {},
) => ({
  id: id(n),
  name,
  durationSeconds: plan,
  plannedStart: start,
  actualStart: start,
  actualEnd: end,
  status: end ? "finished" : "pending",
  ...extra,
});
const finished = liveSnapshot.parse({
  meetingId: id(1),
  revisionId: id(2),
  title: "Reunión dominical",
  timezone: "UTC",
  version: 9,
  canOperate: false,
  status: "finished",
  startedAt: "2026-11-22T13:00:00Z",
  closedAt: "2026-11-22T14:15:00Z",
  activeBlockId: null,
  serverNow: "2026-11-22T14:20:00Z",
  blocks: [
    block(
      3,
      "Bienvenida",
      600,
      "2026-11-22T13:00:00Z",
      "2026-11-22T13:08:00Z",
      {
        people: [{ name: "Paula", team: "Voz", role: "Guía" }],
      },
    ),
    block(4, "Alabanza", 900, "2026-11-22T13:08:00Z", "2026-11-22T13:29:00Z", {
      people: [
        { name: "Paula", team: "Música", role: "Guitarra" },
        { name: "Tomás", team: "Música", role: "Bajo" },
        { name: null, team: null, role: null },
      ],
      participants: [{ kind: "group", name: "Coro", role: "Voces" }],
    }),
    block(5, "Mensaje", 1800, "2026-11-22T13:29:00Z", "2026-11-22T13:59:00Z"),
    block(6, "Libre", 600, "2026-11-22T13:59:00Z", "2026-11-22T14:15:00Z", {
      kind: "free",
    }),
  ],
});

describe("cierre de la reunión: el recap sale del estado del vivo", () => {
  it("is only for a meeting that was started and closed", () => {
    expect(meetingRecap({ ...finished, status: "running" })).toBeNull();
    expect(meetingRecap({ ...finished, closedAt: null })).toBeNull();
    expect(meetingRecap({ ...finished, startedAt: null })).toBeNull();
  });
  it("says the real duration, the plan, the activities done and the people", () => {
    const recap = meetingRecap(finished)!;
    expect(recap.realSeconds).toBe(75 * 60);
    expect(recap.planSeconds).toBe(3900);
    expect(recap.activities).toEqual({ done: 3, total: 3 });
    // Paula appears twice and counts once; a group and a nameless row do not count.
    expect(recap.people).toBe(2);
  });
  it("lists only what ran a full minute over, the longest first", () => {
    const recap = meetingRecap(finished)!;
    expect(recap.overruns).toEqual([
      {
        id: id(4),
        name: "Alabanza",
        planSeconds: 900,
        realSeconds: 1260,
        overSeconds: 360,
      },
    ]);
  });
  it("counts an activity that did not run as not done and never as an overrun", () => {
    const skipped = liveSnapshot.parse({
      ...finished,
      blocks: [
        ...finished.blocks.slice(0, 2),
        {
          id: id(7),
          name: "Anuncios",
          durationSeconds: 300,
          plannedStart: "2026-11-22T13:29:00Z",
          actualStart: null,
          actualEnd: null,
          status: "pending",
        },
      ],
    });
    const recap = meetingRecap(skipped)!;
    expect(recap.activities).toEqual({ done: 2, total: 3 });
    expect(recap.overruns.map((o) => o.name)).toEqual(["Alabanza"]);
  });
  it("reads the numbers the way the screen shows them", () => {
    expect(bigDuration(4500)).toBe("1 h 15");
    expect(bigDuration(3600)).toBe("1 h 00");
    expect(bigDuration(2700)).toBe("45 min");
    expect(overLabel(360)).toBe("+6 min");
    expect(
      recapHeading("2026-11-22", "Reunión dominical · 22 de noviembre"),
    ).toBe("Domingo 22 · Reunión dominical");
    expect(recapHeading("", "Reunión")).toBe("Reunión");
  });
});
