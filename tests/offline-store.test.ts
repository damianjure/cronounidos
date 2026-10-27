import { it, expect } from "vitest";
import {
  memoryBackend,
  saveSnapshot,
  readSnapshot,
  clearSnapshots,
} from "@/lib/offline/store";
import { OFFLINE_TTL_MS, type OfflineSnapshot } from "@/lib/offline/model";

const ana = "20000000-0000-4000-8000-000000000001";
const beto = "20000000-0000-4000-8000-000000000002";
const t0 = Date.parse("2029-10-01T12:00:00.000Z");
const snap = (userId: string, at = t0): OfflineSnapshot => ({
  version: 1,
  userId,
  syncedAt: new Date(at).toISOString(),
  mine: [],
  meetings: [],
});
it("round-trips a snapshot for the same user", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  expect(await readSnapshot(b, ana, t0 + 1000)).toEqual(snap(ana));
});
it("never returns another user's data and wipes it", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  expect(await readSnapshot(b, beto, t0)).toBeNull();
  expect(await readSnapshot(b, ana, t0)).toBeNull();
});
it("saving for a new user replaces everything from the previous one", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  await saveSnapshot(b, snap(beto));
  expect(b.dump().size).toBe(1);
  expect(await readSnapshot(b, ana, t0)).toBeNull();
});
it("expired data is deleted on read, not just hidden", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  expect(await readSnapshot(b, ana, t0 + OFFLINE_TTL_MS)).toBeNull();
  expect(b.dump().size).toBe(0);
});
it("corrupt or non-conforming stored values are dropped", async () => {
  const b = memoryBackend();
  await b.put("snapshot", { ...snap(ana), notes: "privada" });
  expect(await readSnapshot(b, ana, t0)).toBeNull();
  expect(b.dump().size).toBe(0);
});
it("save refuses data that does not match the strict schema", async () => {
  const b = memoryBackend();
  await expect(
    saveSnapshot(b, { ...snap(ana), notes: "x" } as never),
  ).rejects.toThrow();
  expect(b.dump().size).toBe(0);
});
it("clearSnapshots empties the store", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  await clearSnapshots(b);
  expect(b.dump().size).toBe(0);
});
