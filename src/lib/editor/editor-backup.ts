// Local backup of editor changes that have not reached the server. Pure logic:
// no React, no direct access to `window`. The hook that wires it to the editor
// lives in src/components/editor/use-editor-backup.ts.
import { snapshotSchema, type EditorSnapshot } from "./model";
import { BACKUP_KEY_PREFIX, type BackupStorage } from "./backup-storage";

export {
  clearAllBackups,
  type BackupStorage,
  type SweepableStorage,
} from "./backup-storage";

const BACKUP_SCHEMA = 1;
// Upper bound on the serialized size (characters); bigger drafts are not backed
// up, so the backup never competes with the rest of localStorage's quota.
export const BACKUP_MAX_CHARS = 400_000;

// Copies per person and meeting: on a shared browser another account never
// sees (or restores) somebody else's unsaved draft. Slot 0 is the usual copy;
// the others only fill while an older copy still waits for the person to choose.
export const BACKUP_SLOTS = 5;

export function backupKey(userId: string, meetingId: string, slot = 0) {
  const key = `${BACKUP_KEY_PREFIX}${userId}:${meetingId}`;
  return slot ? `${key}:${slot}` : key;
}

/** Key used before copies were isolated by person: never read, only deleted. */
export function legacyBackupKey(meetingId: string) {
  return `${BACKUP_KEY_PREFIX}${meetingId}`;
}

/** localStorage, or null on the server or when the browser denies access. */
export function browserBackupStorage(): BackupStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/**
 * When the unsaved snapshot should be copied: only while there are unsaved
 * changes, never in the demo, and only in the two gaps the server autosave does
 * not cover (activity sheet or publish dialog open, failed save) plus a save in
 * flight. Once a copy exists it stays current until the changes are saved.
 */
export function shouldWriteBackup(state: {
  dirty: boolean;
  busy: boolean;
  suspended: boolean;
  saveFailed: boolean;
  demo: boolean;
  backupActive: boolean;
}) {
  if (!state.dirty || state.demo) return false;
  return (
    state.suspended || state.saveFailed || state.busy || state.backupActive
  );
}

type Base = { version: number; revisionId: string | null };
export type StoredBackup = {
  schema: typeof BACKUP_SCHEMA;
  meetingId: string;
  base: Base;
  savedAt: string;
  snapshot: EditorSnapshot;
};

/**
 * JSON for the backup, or null when it exceeds the size cap. `base` is the last
 * snapshot the server confirmed: the version the edits started from.
 */
export function serializeBackup(
  snapshot: EditorSnapshot,
  base: EditorSnapshot,
  now: Date = new Date(),
): string | null {
  const stored: StoredBackup = {
    schema: BACKUP_SCHEMA,
    meetingId: snapshot.meetingId,
    base: { version: base.version, revisionId: base.revisionId },
    savedAt: now.toISOString(),
    snapshot,
  };
  const raw = JSON.stringify(stored);
  return raw.length > BACKUP_MAX_CHARS ? null : raw;
}

function parseBackup(raw: string, meetingId: string): StoredBackup | null {
  if (raw.length > BACKUP_MAX_CHARS) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (record.schema !== BACKUP_SCHEMA || record.meetingId !== meetingId)
    return null;
  const base = record.base as Partial<Base> | null | undefined;
  if (
    typeof record.savedAt !== "string" ||
    !base ||
    !Number.isInteger(base.version) ||
    (base.revisionId !== null && typeof base.revisionId !== "string")
  )
    return null;
  const snapshot = snapshotSchema.safeParse(record.snapshot);
  if (!snapshot.success || snapshot.data.meetingId !== meetingId) return null;
  return {
    schema: BACKUP_SCHEMA,
    meetingId,
    base: { version: base.version as number, revisionId: base.revisionId },
    savedAt: record.savedAt,
    snapshot: snapshot.data,
  };
}

/** Stringify with sorted keys, so key order never counts as a difference. */
function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v as Record<string, unknown>).sort(([a], [b]) =>
            a < b ? -1 : a > b ? 1 : 0,
          ),
        )
      : v,
  );
}

/** Never throws: any storage failure behaves as "no backup". */
export function readBackup(
  storage: BackupStorage | null,
  userId: string,
  meetingId: string,
): StoredBackup | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(backupKey(userId, meetingId));
    return raw === null ? null : parseBackup(raw, meetingId);
  } catch {
    return null;
  }
}

/** Never throws; a copy over the size cap removes the previous (older) one. */
export function writeBackup(
  storage: BackupStorage | null,
  userId: string,
  snapshot: EditorSnapshot,
  base: EditorSnapshot,
  now: Date = new Date(),
  slot = 0,
) {
  if (!storage) return;
  try {
    const key = backupKey(userId, snapshot.meetingId, slot);
    const raw = serializeBackup(snapshot, base, now);
    if (raw === null) storage.removeItem(key);
    else storage.setItem(key, raw);
  } catch {
    // Quota exceeded, private mode, storage disabled: the editor works anyway.
  }
}

/** Never throws. */
export function clearBackup(
  storage: BackupStorage | null,
  userId: string,
  meetingId: string,
  slot = 0,
) {
  if (!storage) return;
  try {
    storage.removeItem(backupKey(userId, meetingId, slot));
  } catch {
    // See writeBackup.
  }
}

/** Never throws: drops the copy saved under the pre-isolation key. */
export function clearLegacyBackup(
  storage: BackupStorage | null,
  meetingId: string,
) {
  if (!storage) return;
  try {
    storage.removeItem(legacyBackupKey(meetingId));
  } catch {
    // See writeBackup.
  }
}

export type BackupDecision =
  | { action: "none" }
  | { action: "clear" }
  // A valid copy exists but somebody else saved since: it cannot be restored,
  // yet it is never dropped without telling the person.
  | { action: "stale" }
  | { action: "offer"; snapshot: EditorSnapshot };

/**
 * What to do with the stored copy when the editor opens with `server`, the
 * snapshot loaded from the server. Only a valid copy made on top of exactly this
 * server version, and different from it, is offered. A copy from another
 * version (somebody else saved since) is reported as "stale" so the person is
 * told before it goes; a broken or unknown-schema copy and one identical to the
 * server hold nothing to lose and are cleared silently.
 */
export function decideBackup(
  raw: string | null,
  server: EditorSnapshot,
): BackupDecision {
  if (raw === null) return { action: "none" };
  const stored = parseBackup(raw, server.meetingId);
  if (!stored) return { action: "clear" };
  if (
    stored.base.version !== server.version ||
    stored.base.revisionId !== server.revisionId
  )
    return { action: "stale" };
  if (canonical(stored.snapshot) === canonical(server))
    return { action: "clear" };
  return { action: "offer", snapshot: stored.snapshot };
}

/** Never throws: the raw stored copy of a slot, or null. */
export function readRawBackup(
  storage: BackupStorage | null,
  userId: string,
  meetingId: string,
  slot = 0,
) {
  try {
    return storage?.getItem(backupKey(userId, meetingId, slot)) ?? null;
  } catch {
    return null;
  }
}

/**
 * A pending copy moved onto what the person has saved since it was offered, so
 * restoring it can still be saved. Blocks and assignments that are still there
 * take their current ids (matched by client key); the rest are saved as new.
 */
export function rebaseSnapshot(
  copy: EditorSnapshot,
  current: EditorSnapshot,
): EditorSnapshot {
  const blocks = new Map(current.blocks.map((b) => [b.clientKey, b]));
  return {
    ...copy,
    version: current.version,
    revisionId: current.revisionId,
    publishedRevisionId: current.publishedRevisionId,
    blocks: copy.blocks.map((block) => {
      const saved = blocks.get(block.clientKey);
      return {
        ...block,
        id: saved?.id ?? null,
        responsibles: block.responsibles.map((person) => ({
          ...person,
          assignmentId:
            saved?.responsibles.find(
              (other) =>
                other.personId === person.personId &&
                other.teamId === person.teamId &&
                other.roleId === person.roleId,
            )?.assignmentId ?? null,
        })),
      };
    }),
  };
}
