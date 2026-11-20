"use client";
import { useEffect, useRef, useState } from "react";
import {
  browserBackupStorage,
  clearBackup,
  clearLegacyBackup,
  decideBackup,
  backupKey,
  shouldWriteBackup,
  writeBackup,
} from "@/lib/editor/editor-backup";
import type { EditorSnapshot } from "@/lib/editor/model";

/**
 * Local copy of the unsaved snapshot (see lib/editor/editor-backup.ts).
 * - Writes it while there are unsaved changes in the two gaps the server
 *   autosave does not cover; clears it once the changes reach the server.
 * - On mount, offers a copy left by a previous session. `restore` hands the
 *   copy to `onRestore` (the caller marks it as unsaved changes); it never
 *   saves anything by itself.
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
  // "checking": the stored copy has not been read yet; "offer": waiting for the
  // person to choose (the stored copy is left untouched); "stale": the copy
  // cannot be restored and waits to be discarded; "idle": normal run.
  const [phase, setPhase] = useState<"checking" | "offer" | "stale" | "idle">(
    enabled ? "checking" : "idle",
  );
  const [offered, setOffered] = useState<EditorSnapshot | null>(null);
  const initialRef = useRef(initial);
  const backupActive = useRef(false);

  useEffect(() => {
    if (!enabled) return;
    const storage = browserBackupStorage();
    // Copies from before they were isolated by person are never offered.
    clearLegacyBackup(storage, meetingId);
    let raw: string | null = null;
    try {
      raw = storage?.getItem(backupKey(owner, meetingId)) ?? null;
    } catch {
      raw = null;
    }
    const decision = decideBackup(raw, initialRef.current);
    if (decision.action === "offer") {
      setOffered(decision.snapshot);
      setPhase("offer");
      return;
    }
    if (decision.action === "stale") {
      setPhase("stale");
      return;
    }
    if (decision.action === "clear") clearBackup(storage, owner, meetingId);
    setPhase("idle");
  }, [enabled, owner, meetingId]);

  // A save went through while the offer was open: its base is no longer the
  // server's version, so restoring it could not be saved without a conflict.
  useEffect(() => {
    if (phase !== "offer" || !offered) return;
    if (lastSaved.version === initialRef.current.version) return;
    clearBackup(browserBackupStorage(), owner, meetingId);
    setOffered(null);
    setPhase("idle");
  }, [phase, offered, lastSaved.version, owner, meetingId]);

  useEffect(() => {
    if (!enabled || phase !== "idle") return;
    const storage = browserBackupStorage();
    if (!dirty) {
      // Saved (autosave, manual save or publish) or discarded.
      if (backupActive.current) clearBackup(storage, owner, meetingId);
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
      writeBackup(storage, owner, snapshot, lastSaved);
      backupActive.current = true;
    }
  }, [
    enabled,
    phase,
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
    offered: phase === "offer" ? offered : null,
    // True while an unrestorable copy (somebody else saved) waits for `discard`.
    stale: phase === "stale",
    restore() {
      if (!offered) return;
      // The stored copy stays until the restored changes are saved or discarded.
      backupActive.current = true;
      onRestore(offered);
      setOffered(null);
      setPhase("idle");
    },
    discard() {
      clearBackup(browserBackupStorage(), owner, meetingId);
      setOffered(null);
      setPhase("idle");
    },
  };
}
