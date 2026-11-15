import { offlineExpired, offlineSnapshot, type OfflineSnapshot } from "./model";
// One record only: the snapshot of the last signed-in user. Keeping a single
// slot replaces old data on sync. The static reader also requires a current
// identity grant; a single slot alone does not prove who is using the device.
export const OFFLINE_DB = "crono-offline";
const STORE = "kv";
const KEY = "snapshot";
export type Backend = {
  get(key: string): Promise<unknown>;
  put(key: string, value: unknown): Promise<void>;
  clear(): Promise<void>;
};
export function memoryBackend(): Backend & { dump(): Map<string, unknown> } {
  const data = new Map<string, unknown>();
  return {
    get: async (key) => data.get(key),
    put: async (key, value) => void data.set(key, structuredClone(value)),
    clear: async () => void data.clear(),
    dump: () => data,
  };
}
export async function saveSnapshot(
  backend: Backend,
  snapshot: OfflineSnapshot,
) {
  const valid = offlineSnapshot.parse(snapshot);
  // One slot, one key: `put` replaces the previous copy in a single write. A
  // `clear()` first would lose the last good copy if the `put` then failed.
  await backend.put(KEY, valid);
}
export async function readSnapshot(
  backend: Backend,
  userId: string,
  now: number,
): Promise<OfflineSnapshot | null> {
  const stored = await backend.get(KEY);
  if (stored === undefined) return null;
  const parsed = offlineSnapshot.safeParse(stored);
  if (
    !parsed.success ||
    parsed.data.userId !== userId ||
    offlineExpired(parsed.data.syncedAt, now)
  ) {
    await backend.clear();
    return null;
  }
  return parsed.data;
}
export const clearSnapshots = (backend: Backend) => backend.clear();

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(OFFLINE_DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  });
}
async function run<T>(
  mode: IDBTransactionMode,
  action: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const request = action(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export const idbBackend: Backend = {
  get: (key) => run("readonly", (s) => s.get(key)),
  put: async (key, value) =>
    void (await run("readwrite", (s) => s.put(value, key))),
  clear: async () => void (await run("readwrite", (s) => s.clear())),
};
// Logout: drop the database itself, not only its rows.
export function deleteOfflineDatabase(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(true);
    const request = indexedDB.deleteDatabase(OFFLINE_DB);
    request.onsuccess = () => resolve(true);
    request.onerror = request.onblocked = () => resolve(false);
  });
}
