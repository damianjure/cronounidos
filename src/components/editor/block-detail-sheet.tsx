"use client";
import type { ComponentProps } from "react";
import { EditorDetail } from "./editor-detail";
import { DetailPanel } from "./detail-panel";
import { editorAgenda } from "@/lib/agenda/model";
import { editorDetailSubtitle } from "@/lib/editor/presentation";
import {
  isFreeBlock,
  isHeaderBlock,
  type EditorBlock,
} from "@/lib/editor/model";

type PanelProps = ComponentProps<typeof DetailPanel>;

/**
 * The detail of the selected activity (Datos, Personas, its content, Más): a
 * column on desktop, the «Editar actividad» sheet on phones.
 */
export function BlockDetailSheet({
  mobile,
  open,
  error,
  onClose,
  onSave,
  selected,
  ...panel
}: {
  mobile: boolean;
  open: boolean;
  error: string;
  onClose: () => void;
  onSave: () => Promise<void>;
  selected: string;
} & Omit<
  PanelProps,
  | "active"
  | "activeFree"
  | "activeHeader"
  | "activeLean"
  | "currentType"
  | "editSub"
>) {
  const { snapshot, catalog, edit, busy } = panel;
  const active = snapshot.blocks.find((b) => b.clientKey === selected);
  const activeFree = active ? isFreeBlock(active) : false;
  const activeHeader = active ? isHeaderBlock(active) : false;
  // Free time and section headers carry no activity details.
  const activeLean = activeFree || activeHeader;
  const currentType = catalog.blockTypes.find(
    (t) => t.id === active?.blockTypeId,
  );
  const editSub = (
    index: number,
    patch: Partial<EditorBlock["subactivities"][number]>,
  ) => {
    if (!active) return;
    edit({
      subactivities: active.subactivities.map((sub, current) =>
        current === index ? { ...sub, ...patch } : sub,
      ),
    });
  };
  return (
    <EditorDetail
      mobile={mobile}
      open={open}
      busy={busy}
      error={error}
      title={active?.name || "Editar actividad"}
      subtitle={
        active && !activeLean
          ? editorDetailSubtitle(
              active.name,
              currentType?.name,
              editorAgenda(snapshot, catalog).find(
                (b) => b.id === active.clientKey,
              )?.start,
              active.durationSeconds,
            )
          : undefined
      }
      onClose={onClose}
      onSave={onSave}
    >
      <DetailPanel
        {...panel}
        active={active}
        activeFree={activeFree}
        activeHeader={activeHeader}
        activeLean={activeLean}
        currentType={currentType}
        editSub={editSub}
      />
    </EditorDetail>
  );
}
