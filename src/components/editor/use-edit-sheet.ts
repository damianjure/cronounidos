"use client";
import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import type { useDetailStack } from "@/components/ui/detail-sheet";
import { useGuardedStack } from "@/components/ui/use-guarded-stack";
import type { AgendaFrame } from "@/components/agenda/agenda-view";
import { editorAgenda } from "@/lib/agenda/model";
import type { Catalog, EditorSnapshot } from "@/lib/editor/model";
import type { DetailTab } from "./detail-panel";

/**
 * «Editar actividad», the sheet of phones: how it opens, what «Cancelar» and
 * Back discard, and where closing it goes back to.
 */
export function useEditSheet({
  snapshot,
  setSnapshot,
  catalog,
  busy,
  details,
  selectBlock,
  persist,
  move,
  pendingField,
  dropRejected,
}: {
  snapshot: EditorSnapshot;
  setSnapshot: Dispatch<SetStateAction<EditorSnapshot>>;
  catalog: Catalog;
  busy: boolean;
  /** The read-only summary of an activity, under the sheet. */
  details: ReturnType<typeof useDetailStack<AgendaFrame>>;
  selectBlock: (key: string, tab?: DetailTab) => void;
  persist: (next: EditorSnapshot, before?: EditorSnapshot) => Promise<boolean>;
  move: (key: string, offset: number) => Promise<void>;
  /** A custom field typed and not added: lost if the sheet closes. */
  pendingField: boolean;
  /** Closing without saving: forget what was only wrong in the draft. */
  dropRejected: (restored: EditorSnapshot) => void;
}) {
  const editBefore = useRef<EditorSnapshot | null>(null);
  const returnToBlock = useRef<string | null>(null);
  // Set after a save that keeps the sheet open: the saved draft becomes what
  // «Cancelar» goes back to.
  const [rebase, setRebase] = useState(0);
  useEffect(() => {
    if (rebase) editBefore.current = structuredClone(snapshot);
    // Only right after that save, never on later edits.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rebase]);
  const editStack = useGuardedStack<string>(
    () =>
      pendingField ||
      (editBefore.current !== null &&
        JSON.stringify(snapshot) !== JSON.stringify(editBefore.current)),
    {
      busy,
      onDiscard: () => {
        if (editBefore.current) setSnapshot(editBefore.current);
      },
      onClosed: () => {
        // Still set only when the sheet closed without saving.
        if (editBefore.current) dropRejected(editBefore.current);
        const block = editorAgenda(
          editBefore.current ?? snapshot,
          catalog,
        ).find((b) => b.id === returnToBlock.current);
        if (block) details.push({ kind: "block", block });
      },
    },
  );
  // Opened straight from the list: closing or saving goes back to the list, not
  // to the read-only summary (that one is only for edits started from it).
  function openEdit(key: string, tab: DetailTab = "datos") {
    returnToBlock.current = null;
    selectBlock(key, tab);
    editBefore.current = structuredClone(snapshot);
    editStack.push(key);
  }
  /** «Editar» from the read-only summary: closing goes back to it. */
  function editFromSummary(key: string) {
    selectBlock(key);
    editBefore.current = structuredClone(snapshot);
    returnToBlock.current = key;
    editStack.push(key);
  }
  /** Opens the sheet on a block that was just added. */
  function openAdded(key: string) {
    editBefore.current = structuredClone(snapshot);
    returnToBlock.current = null;
    editStack.push(key);
  }
  // The sheet was editing the block that just went: close it, no discard prompt.
  function closeIfEditing(key: string) {
    if (editStack.current !== key) return;
    editBefore.current = null;
    editStack.close();
  }
  async function saveEdit() {
    // Before = now: a failed save keeps what was typed in the sheet (EDIT-3).
    if (await persist(snapshot, snapshot)) {
      editBefore.current = null;
      // Saved, but the typed field is still outside: ask before losing it.
      if (pendingField) {
        setRebase((n) => n + 1);
        return void editStack.leave();
      }
      editStack.close(() => {
        const block = editorAgenda(snapshot, catalog).find(
          (b) => b.id === returnToBlock.current,
        );
        if (block) details.push({ kind: "block", block });
      });
    }
  }
  function moveFromSheet(key: string, offset: number) {
    // The move saves the sheet's draft too, so «Cancelar» must not
    // roll the list back to the order from before it was opened.
    editBefore.current = null;
    void move(key, offset);
  }
  return {
    open: Boolean(editStack.current),
    suspends: editStack.current !== null,
    openEdit,
    closeEdit: () => void editStack.leave(),
    dialog: editStack.dialog,
    editFromSummary,
    openAdded,
    closeIfEditing,
    saveEdit,
    moveFromSheet,
  };
}
