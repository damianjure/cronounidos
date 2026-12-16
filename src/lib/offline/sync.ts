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
  // Browser identity/epoch can change while any await is pending.
  isCurrent?: () => boolean;
  mayClearRevoked?: () => boolean;
  authorize?: (snapshot: { userId: string; syncedAt: string }) => boolean;
  force?: boolean;
  // Whether this browser can still open the stored copy. When it cannot (new
  // session, revoked grant), a recent copy is not fresh.
  granted?: (snapshot: { userId: string; syncedAt: string }) => boolean;
}): Promise<SyncResult> {
  try {
    if (deps.signal?.aborted || deps.isCurrent?.() === false) return "kept";
    const stored = offlineSnapshot.safeParse(
      await deps.backend.get("snapshot"),
    );
    if (deps.signal?.aborted || deps.isCurrent?.() === false) return "kept";
    // Someone else's (or an unreadable) copy goes before any network call, so
    // a failed fetch cannot leave it readable for the new user.
    if (stored.success && stored.data.userId !== deps.userId)
      await clearSnapshots(deps.backend);
    if (stored.success && stored.data.userId === deps.userId) {
      const age = deps.now() - Date.parse(stored.data.syncedAt);
      if (
        !deps.force &&
        age >= 0 &&
        age < SYNC_MIN_INTERVAL_MS &&
        deps.granted?.(stored.data) !== false
      )
        return "fresh";
    }
    const response = await deps.fetcher();
    if (deps.signal?.aborted) return "kept";
    if (response.status === 401) {
      // This response rotates the server epoch itself. Clear only if no newer
      // local session/grant appeared while it was in flight.
      if (deps.isCurrent?.() === false && deps.mayClearRevoked?.() !== true)
        return "kept";
      await clearSnapshots(deps.backend);
      return "signed-out";
    }
    if (deps.isCurrent?.() === false) return "kept";
    if (!response.ok) return "kept";
    const parsed = offlineSnapshot.safeParse(await response.json());
    if (
      !parsed.success ||
      parsed.data.userId !== deps.userId ||
      deps.signal?.aborted ||
      deps.isCurrent?.() === false
    )
      return "kept";
    if (deps.authorize?.(parsed.data) === false) return "kept";
    await saveSnapshot(deps.backend, parsed.data);
    // COMP-2: a logout during the put must not leave the private copy behind.
    // (Only the abort signal: authorize() itself changes the grant that
    // isCurrent compares, so isCurrent cannot be asked again here.)
    if (deps.signal?.aborted) {
      await clearSnapshots(deps.backend);
      return "kept";
    }
    return "synced";
  } catch {
    return "kept";
  }
}
