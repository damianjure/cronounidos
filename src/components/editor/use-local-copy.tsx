"use client";
import { useState, type Dispatch, type SetStateAction } from "react";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import type { EditorSnapshot } from "@/lib/editor/model";
import { useEditorBackup } from "./use-editor-backup";
import { BackupOfferNotice, BackupStaleNotice } from "./editor-notices";

/**
 * The editor's side of the local copy: what restoring does to the screen and
 * the notices that offer it.
 */
export function useLocalCopy({
  demo,
  userId,
  initial,
  snapshot,
  lastSaved,
  dirty,
  busy,
  suspended,
  saveFailed,
  setSnapshot,
  setSelected,
  confirm,
}: {
  demo: boolean;
  userId: string | null;
  initial: EditorSnapshot;
  snapshot: EditorSnapshot;
  lastSaved: EditorSnapshot;
  dirty: boolean;
  busy: boolean;
  suspended: boolean;
  saveFailed: boolean;
  setSnapshot: Dispatch<SetStateAction<EditorSnapshot>>;
  setSelected: Dispatch<SetStateAction<string>>;
  confirm: ReturnType<typeof useConfirm>[1];
}) {
  // `initial` is read again after publishing; the question below compares with
  // what was on screen when the editor opened.
  const [openedVersion] = useState(initial.version);
  // Local copy of what has not reached the server (sheet open, failed save),
  // offered again if the page is reopened. Restoring only fills the editor.
  const backup = useEditorBackup({
    enabled: !demo,
    userId,
    initial,
    snapshot,
    lastSaved,
    dirty,
    busy,
    suspended,
    saveFailed,
    onRestore: (restored) => {
      setSnapshot(restored);
      setSelected((current) =>
        restored.blocks.some((b) => b.clientKey === current)
          ? current
          : (restored.blocks[0]?.clientKey ?? ""),
      );
    },
  });
  // Restoring replaces what is on screen: ask first if it changed meanwhile.
  async function restoreBackup() {
    if (
      (dirty || lastSaved.version !== openedVersion) &&
      !(await confirm({
        title: "¿Restaurar la copia?",
        description: "Lo que cambiaste acá se pierde al restaurar.",
        confirmLabel: "Restaurar",
        cancelLabel: "Seguir editando",
      }))
    )
      return;
    backup.restore();
  }
  return {
    offeredNotice: backup.offered && (
      <BackupOfferNotice onRestore={restoreBackup} onDiscard={backup.discard} />
    ),
    staleNotice: backup.stale && (
      <BackupStaleNotice onDiscard={backup.discard} />
    ),
  };
}
