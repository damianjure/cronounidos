"use client";
import type { Dispatch, SetStateAction } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Copy, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OverflowMenu } from "@/components/overflow-menu";
import { saveBlockTemplate } from "@/app/(interno)/cronograma/catalogos/actions";
import {
  copyForPreview,
  defaultCopyOptions,
  type EditorBlock,
  type EditorSnapshot,
} from "@/lib/editor/model";
import {
  templateSaveState,
  type TemplateSaveState,
} from "@/lib/editor/template-save";

/** The «···» menu of the activity detail: move, duplicate, template, delete. */
export function DetailMenu({
  active,
  activeFree,
  activeHeader,
  busy,
  demo,
  onMove,
  requestDelete,
  selectBlock,
  setError,
  setSnapshot,
  setTemplateState,
  snapshot,
  templateState,
}: {
  active: EditorBlock;
  activeFree: boolean;
  activeHeader: boolean;
  busy: boolean;
  demo: boolean;
  onMove: (key: string, offset: number) => void;
  requestDelete: (key: string) => void;
  selectBlock: (key: string) => void;
  setError: (message: string) => void;
  setSnapshot: Dispatch<SetStateAction<EditorSnapshot>>;
  setTemplateState: Dispatch<SetStateAction<TemplateSaveState>>;
  snapshot: EditorSnapshot;
  templateState: TemplateSaveState;
}) {
  const position = snapshot.blocks.findIndex(
    (b) => b.clientKey === active.clientKey,
  );
  return (
    <OverflowMenu label="Más acciones de actividad" className="block-menu">
      {snapshot.blocks.length > 1 && position >= 0 && (
        <>
          <Button
            variant="ghost"
            disabled={busy || position === 0}
            aria-label={`Mover ${active.name} arriba`}
            onClick={(e) => {
              e.currentTarget.closest("details")?.removeAttribute("open");
              onMove(active.clientKey, -1);
            }}
          >
            <ArrowUp size={16} aria-hidden="true" />
            Subir
          </Button>
          <Button
            variant="ghost"
            disabled={busy || position === snapshot.blocks.length - 1}
            aria-label={`Mover ${active.name} abajo`}
            onClick={(e) => {
              e.currentTarget.closest("details")?.removeAttribute("open");
              onMove(active.clientKey, 1);
            }}
          >
            <ArrowDown size={16} aria-hidden="true" />
            Bajar
          </Button>
        </>
      )}
      <Button
        disabled={busy}
        variant="ghost"
        onClick={() => {
          const copied = copyForPreview(
            { ...snapshot, blocks: [active] },
            { ...defaultCopyOptions, notes: true },
          ).blocks[0];
          copied.name = `${active.name.slice(0, 192)} (copia)`;
          const index = snapshot.blocks.findIndex(
            (b) => b.clientKey === active.clientKey,
          );
          setSnapshot((s) => ({
            ...s,
            blocks: [
              ...s.blocks.slice(0, index + 1),
              copied,
              ...s.blocks.slice(index + 1),
            ],
          }));
          selectBlock(copied.clientKey);
        }}
      >
        <Copy size={16} />
        Duplicar actividad
      </Button>
      {!demo && !activeHeader && !activeFree && (
        <Button
          disabled={busy || templateState.status === "saving"}
          variant="ghost"
          onClick={async () => {
            const tap = templateSaveState(templateState, {
              type: "tap",
            });
            setTemplateState(tap.state);
            if (!tap.startCall) return;
            const result = await saveBlockTemplate({
              name: active.name,
              block: active,
            });
            setTemplateState(
              (prev) =>
                templateSaveState(prev, {
                  type: "done",
                  ok: result.ok,
                  message: result.message,
                }).state,
            );
            if (result.ok) toast.success(result.message);
            else setError(result.message);
          }}
        >
          Guardar como plantilla de actividad
        </Button>
      )}
      <Button
        variant="ghost"
        aria-label={`Eliminar ${active.name}`}
        disabled={busy}
        onClick={() => requestDelete(active.clientKey)}
      >
        <Trash2 size={16} />
        Eliminar
      </Button>
    </OverflowMenu>
  );
}
