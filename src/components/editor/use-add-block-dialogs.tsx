"use client";
import { useState } from "react";
import {
  freeBlock,
  headerBlock,
  isFreeBlock,
  isHeaderBlock,
  emptyBlock,
  type Catalog,
  type EditorBlock,
  type EditorSnapshot,
} from "@/lib/editor/model";
import { predefinedBlock } from "@/lib/program/parts";
import { blockFromTemplate } from "@/lib/editor/templates";
import { AddSheet } from "./add-sheet";
import { BlockPicker } from "./block-picker";

/**
 * «Agregar»: the sheet with what can be added and the type picker behind it.
 * The two are returned apart so each keeps its own place among the editor's
 * children (their position is part of the generated ids).
 */
export function useAddBlockDialogs({
  snapshot,
  catalog,
  busy,
  addBlock,
  addPart,
  addParallel,
}: {
  snapshot: EditorSnapshot;
  catalog: Catalog;
  busy: boolean;
  addBlock: (block: EditorBlock, index?: number) => void;
  addPart: (key: string) => void;
  addParallel: (key: string) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  // Position where the picker inserts (null = at the end).
  const [insertAt, setInsertAt] = useState<number | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const openSheet = (at: number | null) => {
    setInsertAt(at);
    setSheetOpen(true);
  };
  const sheetAbove =
    insertAt === null
      ? snapshot.blocks[snapshot.blocks.length - 1]
      : snapshot.blocks[insertAt - 1];
  const sheetParent =
    sheetAbove && !isHeaderBlock(sheetAbove) && !isFreeBlock(sheetAbove)
      ? sheetAbove
      : null;
  const picker = pickerOpen && (
    <BlockPicker
      types={catalog.blockTypes}
      onClose={() => {
        setPickerOpen(false);
        setInsertAt(null);
      }}
      onCreate={(typeId, name, seconds) => {
        addBlock(
          {
            ...emptyBlock(
              name,
              catalog.blockTypes.find((type) => type.id === typeId),
            ),
            name,
            durationSeconds: seconds,
          },
          insertAt ?? undefined,
        );
        setPickerOpen(false);
        setInsertAt(null);
      }}
    />
  );
  const addSheet = (
    <AddSheet
      open={sheetOpen}
      parent={sheetParent ? { name: sheetParent.name } : null}
      templates={catalog.blockTemplates ?? []}
      busy={busy}
      onClose={() => setSheetOpen(false)}
      onPart={() => sheetParent && addPart(sheetParent.clientKey)}
      onParallel={() => sheetParent && addParallel(sheetParent.clientKey)}
      onType={() => setPickerOpen(true)}
      onPredefined={(key) =>
        addBlock(predefinedBlock(key), insertAt ?? undefined)
      }
      onTemplate={(templateId) => {
        const template = catalog.blockTemplates?.find(
          (t) => t.id === templateId,
        );
        if (template)
          addBlock(
            blockFromTemplate(template.definition),
            insertAt ?? undefined,
          );
      }}
      onFree={() => addBlock(freeBlock(), insertAt ?? undefined)}
      onHeader={() => addBlock(headerBlock(), insertAt ?? undefined)}
    />
  );
  return { picker, addSheet, openSheet };
}
