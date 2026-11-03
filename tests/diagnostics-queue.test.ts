import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { it, expect, vi } from "vitest";
import {
  DIAGNOSTICS_QUEUE_KEY,
  flushQueuedDiagnostics,
} from "@/lib/diagnostics-queue";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
    removeItem: (key: string) => {
      delete data[key];
    },
    data,
  };
}
function reader() {
  const sandbox: Record<string, unknown> = {
    Date,
    Object,
    Math,
    isFinite,
    JSON,
  };
  sandbox.self = sandbox;
  runInNewContext(readFileSync("public/offline-reader.js", "utf8"), sandbox);
  return sandbox.CronoOfflineReader as {
    queueOpened(storage: unknown, syncedAt: string, now: number): void;
  };
}

it("queues the age of the offline copy when it is opened without network", () => {
  const storage = memoryStorage();
  const synced = "2029-10-01T15:00:00.000Z";
  reader().queueOpened(storage, synced, Date.parse(synced) + 90_000);
  expect(JSON.parse(storage.data[DIAGNOSTICS_QUEUE_KEY])).toEqual([
    { event: "offline_copy_opened", valueMs: 90_000 },
  ]);
});

it("keeps at most 20 queued events and survives broken storage", () => {
  const storage = memoryStorage({ [DIAGNOSTICS_QUEUE_KEY]: "{broken" });
  const api = reader();
  for (let i = 0; i < 25; i++)
    api.queueOpened(
      storage,
      "2029-10-01T15:00:00.000Z",
      Date.parse("2029-10-01T15:00:00.000Z") + i,
    );
  expect(JSON.parse(storage.data[DIAGNOSTICS_QUEUE_KEY])).toHaveLength(20);
  const throwing = {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("blocked");
    },
  };
  expect(() =>
    api.queueOpened(throwing, "2029-10-01T15:00:00.000Z", 0),
  ).not.toThrow();
});

it("sends valid queued events once and drops anything else", () => {
  const storage = memoryStorage({
    [DIAGNOSTICS_QUEUE_KEY]: JSON.stringify([
      { event: "offline_copy_opened", valueMs: 5000 },
      { event: "made_up" },
      { event: "client_error", name: "has spaces" },
    ]),
  });
  const send = vi.fn();
  flushQueuedDiagnostics(storage, send);
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith("offline_copy_opened", { valueMs: 5000 });
  expect(storage.data[DIAGNOSTICS_QUEUE_KEY]).toBeUndefined();
  flushQueuedDiagnostics(storage, send);
  expect(send).toHaveBeenCalledTimes(1);
});
