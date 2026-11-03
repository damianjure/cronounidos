import { it, expect, vi } from "vitest";
import { deviceClass, recordDiagnostic } from "@/lib/diagnostics";
import { driftMs, updateLatencyMs } from "@/lib/live/diagnostics";
import type { LiveSnapshot } from "@/lib/live/model";

const meeting = "11111111-1111-4111-8111-111111111111";
const blockA = "22222222-2222-4222-8222-222222222222";
const blockB = "33333333-3333-4333-8333-333333333333";

it("derives a coarse device class without keeping the user agent", () => {
  expect(
    deviceClass("Mozilla/5.0 (Linux; Android 10; SM-A105M) Mobile Safari"),
  ).toBe("android");
  expect(deviceClass("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Safari")).toBe(
    "ios",
  );
  expect(deviceClass("Mozilla/5.0 (iPad; CPU OS 17_0) Safari")).toBe("ios");
  expect(
    deviceClass("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome"),
  ).toBe("desktop");
  expect(deviceClass("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(
    "desktop",
  );
  expect(deviceClass(null)).toBe("other");
  expect(deviceClass("curl/8.0")).toBe("other");
});

it("stores the event through the guarded RPC with the caller's organization", async () => {
  const rpc = vi.fn().mockResolvedValue({ error: null });
  await recordDiagnostic(
    { orgId: "org-1", client: { rpc } },
    { event: "live_advance", meetingId: meeting, valueMs: 420 },
    "Mozilla/5.0 (iPhone)",
  );
  expect(rpc).toHaveBeenCalledWith("record_diagnostic_event", {
    p_org: "org-1",
    p_event: "live_advance",
    p_area: null,
    p_name: null,
    p_digest: null,
    p_meeting: meeting,
    p_value_ms: 420,
    p_device: "ios",
  });
});

it("never throws when storing fails", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const failing = { rpc: vi.fn().mockRejectedValue(new Error("network")) };
  await expect(
    recordDiagnostic(
      { orgId: "org-1", client: failing },
      { event: "client_error" },
      null,
    ),
  ).resolves.toBeUndefined();
  const rejected = {
    rpc: vi.fn().mockResolvedValue({ error: { code: "P0001" } }),
  };
  await recordDiagnostic(
    { orgId: "org-1", client: rejected },
    { event: "client_error" },
    null,
  );
  expect(JSON.parse(String(warn.mock.calls.at(-1)![0]))).toMatchObject({
    event: "diagnostic_store_failed",
    code: "P0001",
  });
  warn.mockRestore();
});

function snapshot(
  version: number,
  activeBlockId: string | null,
  actualStart: string | null,
): LiveSnapshot {
  return {
    meetingId: meeting,
    version,
    activeBlockId,
    blocks: [
      { id: blockA, actualStart: "2026-11-01T13:00:00.000Z" },
      { id: blockB, actualStart },
    ],
  } as unknown as LiveSnapshot;
}

it("measures how long a screen took to show a newly started block", () => {
  const before = snapshot(3, blockA, null);
  const after = snapshot(4, blockB, "2026-11-01T13:10:00.000Z");
  const shownAt = Date.parse("2026-11-01T13:10:00.750Z");
  expect(updateLatencyMs(before, after, shownAt)).toBe(750);
});

it("ignores reads that did not change the active block or look implausible", () => {
  const before = snapshot(3, blockA, null);
  expect(updateLatencyMs(before, snapshot(3, blockA, null), 0)).toBeNull();
  expect(
    updateLatencyMs(before, snapshot(4, null, null), Date.now()),
  ).toBeNull();
  const late = snapshot(4, blockB, "2026-11-01T13:10:00.000Z");
  // A screen that opened minutes later is not a propagation delay.
  expect(
    updateLatencyMs(before, late, Date.parse("2026-11-01T13:15:00.000Z")),
  ).toBeNull();
  expect(
    updateLatencyMs(before, late, Date.parse("2026-11-01T13:09:59.000Z")),
  ).toBeNull();
});

it("measures timer drift as the gap between the extrapolated and the read server time", () => {
  const previous = { server: 1_000_000, local: 500 };
  expect(driftMs(previous, 60_500, 1_060_300)).toBe(300);
  expect(driftMs(previous, 60_500, 1_059_800)).toBe(200);
  expect(driftMs(null, 60_500, 1_060_300)).toBeNull();
});
