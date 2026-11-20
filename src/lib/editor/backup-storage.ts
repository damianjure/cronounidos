// Storage plumbing for the editor's local backup, kept free of the editor model
// so the sign-out code can sweep copies without loading it.
export const BACKUP_KEY_PREFIX = "crono:editor-backup:";

/** The slice of `Storage` the backup needs; `null` stands for "no storage". */
export type BackupStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;
/** What sweeping every copy needs on top of that: listing the keys. */
export type SweepableStorage = BackupStorage & Pick<Storage, "key" | "length">;

/**
 * Never throws: removes every copy of every person and meeting, old keys
 * included. Runs when the session ends so no unsaved draft outlives it.
 */
export function clearAllBackups(storage: SweepableStorage | null) {
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(BACKUP_KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) {
      try {
        storage.removeItem(key);
      } catch {
        // Keep removing the rest.
      }
    }
  } catch {
    // Storage denied: nothing to sweep.
  }
}
