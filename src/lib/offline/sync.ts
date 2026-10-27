import { offlineSnapshot } from "./model";
import { clearSnapshots, saveSnapshot, type Backend } from "./store";
export const SYNC_MIN_INTERVAL_MS = 15 * 60 * 1000;
export type SyncResult = "fresh" | "synced" | "kept" | "signed-out";
// Refreshes the offline copy while online. A 401 means the session ended, so
// the local copy goes with it; any other failure keeps the last good copy
// (it still expires on its own after 7 days).
export async function syncOffline(deps: {
  backend: Backend;
  // The signed-in user: a copy that belongs to someone else is never "fresh".
  userId: string;
  // Aborted on unmount/logout: a late response must not recreate the copy.
  signal?: AbortSignal;
  fetcher: () => Promise<Response>;
  now: () => number;
}): Promise<SyncResult> {
  try {
    const stored = offlineSnapshot.safeParse(
      await deps.backend.get("snapshot"),
    );
    // Someone else's (or an unreadable) copy goes before any network call, so
    // a failed fetch cannot leave it readable for the new user.
    if (stored.success && stored.data.userId !== deps.userId)
      await clearSnapshots(deps.backend);
    if (stored.success && stored.data.userId === deps.userId) {
      const age = deps.now() - Date.parse(stored.data.syncedAt);
      if (age >= 0 && age < SYNC_MIN_INTERVAL_MS) return "fresh";
    }
    const response = await deps.fetcher();
    if (deps.signal?.aborted) return "kept";
    if (response.status === 401) {
      await clearSnapshots(deps.backend);
      return "signed-out";
    }
    if (!response.ok) return "kept";
    const parsed = offlineSnapshot.safeParse(await response.json());
    if (!parsed.success || deps.signal?.aborted) return "kept";
    await saveSnapshot(deps.backend, parsed.data);
    return "synced";
  } catch {
    return "kept";
  }
}
