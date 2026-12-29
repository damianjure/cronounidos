"use client";
import { useState, type Dispatch, type SetStateAction } from "react";
import { toast } from "sonner";
import type { useConfirm } from "@/components/ui/confirm-dialog";
import {
  isFreeBlock,
  isHeaderBlock,
  insertBlockAt,
  removeBlock,
  describeBlockContent,
  emptyBlock,
  type Catalog,
  type EditorBlock,
  type EditorSnapshot,
} from "@/lib/editor/model";
import { splitIntoParts, withPartsDuration } from "@/lib/program/parts";

/** Adding, removing and editing the activities of the draft. */
export function useBlockActions({
  snapshot,
  setSnapshot,
  selected,
  setSelected,
  selectBlock,
  setMessage,
  confirm,
  mobile,
  openAdded,
  closeIfEditing,
}: {
  snapshot: EditorSnapshot;
  setSnapshot: Dispatch<SetStateAction<EditorSnapshot>>;
  selected: string;
  setSelected: Dispatch<SetStateAction<string>>;
  selectBlock: (key: string) => void;
  setMessage: (message: string) => void;
  confirm: ReturnType<typeof useConfirm>[1];
  mobile: boolean;
  openAdded: (key: string) => void;
  closeIfEditing: (key: string) => void;
}) {
  const [partsToken, setPartsToken] = useState<{
    key: string;
    n: number;
  } | null>(null);
  function addBlock(block: EditorBlock, index?: number) {
    setSnapshot((current) => ({
      ...current,
      blocks: insertBlockAt(current.blocks, block, index),
    }));
    selectBlock(block.clientKey);
    if (mobile) openAdded(block.clientKey);
    toast(
      isFreeBlock(block)
        ? "Tiempo libre agregado al borrador. Guardá para conservarlo."
        : isHeaderBlock(block)
          ? "Encabezado agregado al borrador. Guardá para conservarlo."
          : "Actividad agregada al borrador. Guardá para conservarlo.",
    );
  }
  /** Removes a block from the draft with an undo toast. */
  function removeWithUndo(key: string) {
    const { blocks, removed, index } = removeBlock(snapshot.blocks, key);
    if (!removed) return;
    setSnapshot((s) => ({ ...s, blocks: removeBlock(s.blocks, key).blocks }));
    // EDIT-9: keep the selection unless the removed block was the selected one;
    // then move to its neighbour, not always to the first block.
    setSelected((current) =>
      current === key
        ? (blocks[Math.min(index, blocks.length - 1)]?.clientKey ?? "")
        : current,
    );
    closeIfEditing(key);
    toast(`${removed.name} se quitó del borrador.`, {
      action: {
        label: "Deshacer",
        onClick: () => {
          setSnapshot((s) =>
            s.blocks.some((b) => b.clientKey === removed.clientKey)
              ? s
              : { ...s, blocks: insertBlockAt(s.blocks, removed, index) },
          );
          setSelected(removed.clientKey);
        },
      },
    });
  }
  /** An empty block goes straight away; one with content explains first. */
  async function requestDelete(key: string) {
    const block = snapshot.blocks.find((b) => b.clientKey === key);
    if (!block) return;
    const { empty, lines } = describeBlockContent(block);
    if (empty) return removeWithUndo(key);
    const ok = await confirm({
      title: `¿Eliminar «${block.name}»?`,
      description: "Se quita con lo que tiene. Podés deshacerlo.",
      body: (
        <ul>
          {lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ),
      confirmLabel: "Eliminar",
      cancelLabel: "Cancelar",
    });
    if (ok) removeWithUndo(key);
  }
  const edit = (patch: Partial<EditorBlock>) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) =>
        b.clientKey === selected ? { ...b, ...patch } : b,
      ),
    }));
    setMessage("");
  };
  // Modo simple (plan 4.3): edita una actividad concreta sin seleccionarla.
  function editBlock(key: string, patch: Partial<EditorBlock>) {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) =>
        b.clientKey === key ? { ...b, ...patch } : b,
      ),
    }));
    setMessage("");
  }
  // Lead voice per song, set from the open row without selecting the block.
  const setSongLead = (
    key: string,
    songId: string,
    personId: string | null,
  ) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) => {
        if (b.clientKey !== key) return b;
        const songLeads = { ...b.songLeads };
        if (personId) songLeads[songId] = personId;
        else delete songLeads[songId];
        return { ...b, songLeads };
      }),
    }));
    setMessage("");
  };
  // «Agregar parte» in the row: same default part as the detail editor, and the
  // block duration follows the sum of its parts.
  const addPart = (key: string) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) => {
        if (b.clientKey !== key || b.parts.length >= 30) return b;
        // First part of an activity: same split as «Dividir en partes».
        if (!b.parts.length) return withPartsDuration(splitIntoParts(b));
        return withPartsDuration({
          ...b,
          parts: [
            ...b.parts,
            {
              clientKey: crypto.randomUUID(),
              title: `Parte ${b.parts.length + 1}`,
              personId: null,
              durationSeconds: 60,
              note: "",
              areaNotes: {},
            },
          ],
        });
      }),
    }));
    setPartsToken((t) => ({ key, n: (t?.n ?? 0) + 1 }));
    setMessage("");
  };
  const addParallel = (key: string) => {
    setSnapshot((s) => ({
      ...s,
      blocks: s.blocks.map((b) =>
        b.clientKey !== key
          ? b
          : {
              ...b,
              subactivities: [
                ...b.subactivities,
                {
                  clientKey: crypto.randomUUID(),
                  title: "Nueva actividad en simultáneo",
                  teamId: null,
                  personId: null,
                  offsetSeconds: 0,
                  durationSeconds: Math.min(60, b.durationSeconds),
                  notes: "",
                  fieldSchema: [],
                  customFields: {},
                },
              ],
            },
      ),
    }));
    toast("Actividad en simultáneo agregada. Tocá la actividad para editarla.");
    setMessage("");
  };
  // Quick field: the name becomes a row at the end, without opening its detail
  // (first pass of the schedule: just names; times and people come after).
  const addQuick = (
    name: string,
    type: Catalog["blockTypes"][number] | null,
  ) => {
    setSnapshot((s) => ({
      ...s,
      blocks: insertBlockAt(s.blocks, {
        ...emptyBlock(name, type ?? undefined),
        name,
        durationSeconds: 300,
      }),
    }));
    setMessage("");
  };
  return {
    partsToken,
    addBlock,
    removeWithUndo,
    requestDelete,
    edit,
    editBlock,
    setSongLead,
    addPart,
    addParallel,
    addQuick,
  };
}
