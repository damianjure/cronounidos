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
import { syncOffline, SYNC_MIN_INTERVAL_MS } from "@/lib/offline/sync";
const res = (status: number, body?: unknown) =>
  ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  }) as Response;
it("sync stores a fresh snapshot, and skips when the stored one is recent", async () => {
  const b = memoryBackend();
  const fetcher = async () => res(200, snap(ana, t0));
  expect(
    await syncOffline({ backend: b, userId: ana, fetcher, now: () => t0 }),
  ).toBe("synced");
  const spy = async () => {
    throw new Error("must not fetch");
  };
  expect(
    await syncOffline({
      backend: b,
      userId: ana,
      fetcher: spy,
      now: () => t0 + SYNC_MIN_INTERVAL_MS - 1,
    }),
  ).toBe("fresh");
  expect(
    await syncOffline({
      backend: b,
      userId: ana,
      fetcher,
      now: () => t0 + SYNC_MIN_INTERVAL_MS,
    }),
  ).toBe("synced");
});
it("sync wipes local data when the session is gone (401)", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  expect(
    await syncOffline({
      backend: b,
      userId: ana,
      fetcher: async () => res(401),
      now: () => t0 + SYNC_MIN_INTERVAL_MS,
    }),
  ).toBe("signed-out");
  expect(b.dump().size).toBe(0);
});
it("sync keeps the old copy on server errors, bad payloads and network failures", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  const later = () => t0 + SYNC_MIN_INTERVAL_MS;
  for (const fetcher of [
    async () => res(500),
    async () => res(200, { notes: "privada" }),
    async () => {
      throw new Error("offline");
    },
  ])
    expect(
      await syncOffline({ backend: b, userId: ana, fetcher, now: later }),
    ).toBe("kept");
  expect(b.dump().size).toBe(1);
});
it("si el logout ocurre mientras se guarda, la copia recién escrita se borra (COMP-2)", async () => {
  const inner = memoryBackend();
  const controller = new AbortController();
  // The logout lands during the pending put.
  const b = {
    ...inner,
    put: async (key: string, value: unknown) => {
      await inner.put(key, value);
      controller.abort();
    },
  };
  const result = await syncOffline({
    backend: b,
    userId: ana,
    fetcher: async () => res(200, snap(ana, t0)),
    now: () => t0,
    signal: controller.signal,
  });
  expect(result).toBe("kept");
  expect(inner.dump().size).toBe(0);
});
it("sync does not treat another user's recent copy as fresh", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  const fetcher = async () => res(200, snap(beto, t0));
  expect(
    await syncOffline({ backend: b, userId: beto, fetcher, now: () => t0 }),
  ).toBe("synced");
  expect(await readSnapshot(b, ana, t0)).toBeNull();
});
import { deleteOfflineDatabase, OFFLINE_DB } from "@/lib/offline/store";
import { vi } from "vitest";
it("deleteOfflineDatabase reports whether the copy was actually deleted", async () => {
  for (const event of ["onsuccess", "onerror", "onblocked"] as const) {
    const deleteDatabase = vi.fn(() => {
      const request: Record<string, (() => void) | undefined> = {};
      queueMicrotask(() => request[event]?.());
      return request;
    });
    vi.stubGlobal("indexedDB", { deleteDatabase });
    expect(await deleteOfflineDatabase()).toBe(event === "onsuccess");
    expect(deleteDatabase).toHaveBeenCalledWith(OFFLINE_DB);
  }
  vi.unstubAllGlobals();
  expect(await deleteOfflineDatabase()).toBe(true); // no indexedDB: no copy
});

it("sync wipes another user's copy before fetching, even if the fetch then fails", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  const fetcher = async () => res(500);
  expect(
    await syncOffline({ backend: b, userId: beto, fetcher, now: () => t0 }),
  ).toBe("kept");
  expect(b.dump().size).toBe(0);
});
it("sync does not write a response that arrives after being aborted (logout)", async () => {
  const b = memoryBackend();
  const controller = new AbortController();
  const fetcher = async () => {
    controller.abort();
    return res(200, snap(ana, t0));
  };
  expect(
    await syncOffline({
      backend: b,
      userId: ana,
      fetcher,
      now: () => t0,
      signal: controller.signal,
    }),
  ).toBe("kept");
  expect(b.dump().size).toBe(0);
});

it("never saves a response authenticated as another user", async () => {
  const b = memoryBackend();
  expect(
    await syncOffline({
      backend: b,
      userId: ana,
      fetcher: async () => res(200, snap(beto)),
      now: () => t0,
    }),
  ).toBe("kept");
  expect(b.dump().size).toBe(0);
});
it("a logout epoch change while fetching prevents a late response from restoring a copy", async () => {
  const b = memoryBackend();
  let current = true;
  expect(
    await syncOffline({
      backend: b,
      userId: ana,
      isCurrent: () => current,
      fetcher: async () => {
        current = false;
        return res(200, snap(ana));
      },
      now: () => t0,
    }),
  ).toBe("kept");
  expect(b.dump().size).toBe(0);
});
it("requires browser authorization before persisting, including storage failures", async () => {
  for (const authorize of [
    () => false,
    () => {
      throw new Error("storage denied");
    },
  ]) {
    const b = memoryBackend();
    expect(
      await syncOffline({
        backend: b,
        userId: ana,
        authorize,
        fetcher: async () => res(200, snap(ana)),
        now: () => t0,
      }),
    ).toBe("kept");
    expect(b.dump().size).toBe(0);
  }
});
it("rechecks approval despite a recent local copy when force is requested", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  expect(
    await syncOffline({
      backend: b,
      userId: ana,
      force: true,
      fetcher: async () => res(401),
      now: () => t0,
    }),
  ).toBe("signed-out");
  expect(b.dump().size).toBe(0);
});

// COMP-1: if writing the new copy fails, the previous good copy must survive
// (the comment in sync.ts promises it). Clearing first, then putting, lost it.
it("a failed write keeps the previous good copy", async () => {
  const b = memoryBackend();
  await saveSnapshot(b, snap(ana));
  const failing = {
    ...b,
    put: async () => {
      throw new Error("QuotaExceededError");
    },
  };
  await expect(saveSnapshot(failing, snap(ana, t0 + 5000))).rejects.toThrow(
    "QuotaExceededError",
  );
  expect(await readSnapshot(b, ana, t0 + 6000)).toEqual(snap(ana));
});
