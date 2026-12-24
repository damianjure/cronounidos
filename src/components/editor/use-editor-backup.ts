"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  BACKUP_SLOTS,
  browserBackupStorage,
  clearBackup,
  clearLegacyBackup,
  decideBackup,
  readRawBackup,
  rebaseSnapshot,
  shouldWriteBackup,
  writeBackup,
} from "@/lib/editor/editor-backup";
import type { EditorSnapshot } from "@/lib/editor/model";

// "checking": storage not read yet; "offer": a copy waits for the person to
// choose; "stale": it cannot be restored and waits to be discarded.
type Pending =
  | { phase: "checking" | "idle" }
  | { phase: "offer"; slot: number; snapshot: EditorSnapshot }
  | { phase: "stale"; slot: number };

const SLOTS = Array.from({ length: BACKUP_SLOTS }, (_, slot) => slot);

/**
 * Local copy of the unsaved snapshot (see lib/editor/editor-backup.ts).
 * - Writes it while there are unsaved changes in the two gaps the server
 *   autosave does not cover; clears it once the changes reach the server.
 * - On mount, offers a copy left by a previous session. `restore` hands the
 *   copy to `onRestore` (the caller marks it as unsaved changes); it never
 *   saves anything by itself.
 * - While a copy waits for the person, new edits are copied to another slot, so
 *   neither one replaces the other. The older one survives the person's own
 *   saves, and both are offered, one after the other, if the page is closed.
 *   With every slot waiting for the person, new edits are not copied until one
 *   is chosen: no waiting copy is ever overwritten.
 * - Copies are kept per person: `userId` is part of the key. A copy whose base
 *   is no longer the server's (somebody else saved) is reported as `stale`
 *   instead of being dropped; it stays until the person discards it.
 * Storage failures are ignored: the editor works the same without a backup.
 */
export function useEditorBackup({
  enabled: enabledProp,
  userId,
  initial,
  snapshot,
  lastSaved,
  dirty,
  busy,
  suspended,
  saveFailed,
  onRestore,
}: {
  // False in the demo.
  enabled: boolean;
  // Signed-in person; without one nothing is read or written.
  userId: string | null;
  initial: EditorSnapshot;
  snapshot: EditorSnapshot;
  lastSaved: EditorSnapshot;
  dirty: boolean;
  busy: boolean;
  suspended: boolean;
  saveFailed: boolean;
  onRestore: (snapshot: EditorSnapshot) => void;
}) {
  const meetingId = initial.meetingId;
  const enabled = enabledProp && userId !== null;
  const owner = userId ?? "";
  const [pending, setPending] = useState<Pending>({
    phase: enabled ? "checking" : "idle",
  });
  // Also kept in a ref: `restore` may run after a confirmation dialog.
  const pendingRef = useRef(pending);
  // The last server state the pending copies are compared with.
  const serverRef = useRef(initial);
  // Slot of the copy of what is being edited now; none while all of them wait.
  const own = useRef<number | null>(null);
  const backupActive = useRef(false);

  const show = useCallback((next: Pending) => {
    pendingRef.current = next;
    setPending(next);
  }, []);

  /** Puts the oldest slot that needs the person on screen. */
  const showNext = useCallback(() => {
    const storage = browserBackupStorage();
    if (own.current === null) {
      // Empty, broken or identical to the server: nothing to lose there.
      const free = SLOTS.find((slot) => {
        const raw = readRawBackup(storage, owner, meetingId, slot);
        const { action } = decideBackup(raw, serverRef.current);
        return action === "none" || action === "clear";
      });
      if (free !== undefined) {
        clearBackup(storage, owner, meetingId, free);
        own.current = free;
      }
    }
    for (const slot of SLOTS) {
      if (slot === own.current) continue;
      const decision = decideBackup(
        readRawBackup(storage, owner, meetingId, slot),
        serverRef.current,
      );
      if (decision.action === "offer")
        return show({ phase: "offer", slot, snapshot: decision.snapshot });
      if (decision.action === "stale") return show({ phase: "stale", slot });
      if (decision.action === "clear")
        clearBackup(storage, owner, meetingId, slot);
    }
    show({ phase: "idle" });
  }, [owner, meetingId, show]);

  useEffect(() => {
    if (!enabled) return;
    // Copies from before they were isolated by person are never offered.
    clearLegacyBackup(browserBackupStorage(), meetingId);
    own.current = null;
    showNext();
  }, [enabled, owner, meetingId, showNext]);

  // The person's own save moves the server on: pending copies follow it, so
  // they can still be restored. Nothing is dropped unless it now equals what
  // is saved.
  useEffect(() => {
    const previous = serverRef.current;
    if (lastSaved.version === previous.version) return;
    serverRef.current = lastSaved;
    if (!enabled) return;
    const storage = browserBackupStorage();
    for (const slot of SLOTS) {
      if (slot === own.current) continue;
      const decision = decideBackup(
        readRawBackup(storage, owner, meetingId, slot),
        previous,
      );
      if (decision.action === "offer")
        writeBackup(
          storage,
          owner,
          rebaseSnapshot(decision.snapshot, lastSaved),
          lastSaved,
          new Date(),
          slot,
        );
    }
    showNext();
  }, [enabled, lastSaved, owner, meetingId, showNext]);

  useEffect(() => {
    if (!enabled || pending.phase === "checking") return;
    if (own.current === null) return;
    const storage = browserBackupStorage();
    if (!dirty) {
      // Saved (autosave, manual save or publish) or discarded.
      if (backupActive.current)
        clearBackup(storage, owner, meetingId, own.current);
      backupActive.current = false;
      return;
    }
    if (
      shouldWriteBackup({
        dirty,
        busy,
        suspended,
        saveFailed,
        demo: !enabled,
        backupActive: backupActive.current,
      })
    ) {
      writeBackup(storage, owner, snapshot, lastSaved, new Date(), own.current);
      backupActive.current = true;
    }
  }, [
    enabled,
    // The whole notice, not its phase: choosing a copy may free a slot.
    pending,
    dirty,
    busy,
    suspended,
    saveFailed,
    snapshot,
    lastSaved,
    owner,
    meetingId,
  ]);

  return {
    offered: pending.phase === "offer" ? pending.snapshot : null,
    // True while an unrestorable copy (somebody else saved) waits for `discard`.
    stale: pending.phase === "stale",
    restore() {
      const current = pendingRef.current;
      if (current.phase !== "offer") return;
      const storage = browserBackupStorage();
      // The restored copy stays in its slot and becomes the copy of what is being
      // edited, until it is saved or discarded. It takes over before the copy of
      // the replaced edits goes, so there is never a moment without one.
      const replaced = own.current;
      own.current = current.slot;
      writeBackup(
        storage,
        owner,
        current.snapshot,
        serverRef.current,
        new Date(),
        own.current,
      );
      backupActive.current = true;
      if (replaced !== null) clearBackup(storage, owner, meetingId, replaced);
      onRestore(current.snapshot);
      showNext();
    },
    discard() {
      const current = pendingRef.current;
      if (current.phase !== "offer" && current.phase !== "stale") return;
      clearBackup(browserBackupStorage(), owner, meetingId, current.slot);
      showNext();
    },
  };
}
