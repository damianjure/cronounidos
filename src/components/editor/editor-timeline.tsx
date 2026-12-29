"use client";
import { Fragment, useMemo, useState } from "react";
import { DndContext } from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { ChevronRight, Clock, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TeamTonesProvider } from "@/components/activity-capsule";
import { toneNames } from "@/lib/activity-tone";
import { EmptyState } from "@/components/empty-state";
import { MoveIcon } from "@/components/ui-icons";
import {
  blocksToComplete,
  missingResponsiblesLabel,
  sectionTotals,
} from "@/lib/editor/completion";
import type { Catalog, EditorSnapshot, plannedTimes } from "@/lib/editor/model";
import { SortableBlock } from "./sortable-block";
import { QuickAdd } from "./quick-add";
import type { useBlockReorder } from "./use-block-reorder";
import type { useBlockActions } from "./use-block-actions";
import type { DetailTab } from "./detail-panel";

/** The list of activities of the full editor, with reordering and adding. */
export function EditorTimeline({
  mobile,
  busy,
  snapshot,
  catalog,
  times,
  selected,
  reorder,
  actions,
  coveredByWorship,
  openEdit,
  selectBlock,
  move,
  openSheet,
  endForecast,
}: {
  mobile: boolean;
  busy: boolean;
  snapshot: EditorSnapshot;
  catalog: Catalog;
  times: ReturnType<typeof plannedTimes>;
  selected: string;
  reorder: ReturnType<typeof useBlockReorder>;
  actions: ReturnType<typeof useBlockActions>;
  coveredByWorship: (block: { blockTypeId: string | null }) => boolean;
  openEdit: (key: string, tab?: DetailTab) => void;
  selectBlock: (key: string, tab?: DetailTab) => void;
  move: (key: string, offset: number) => Promise<void>;
  openSheet: (at: number | null) => void;
  endForecast: string;
}) {
  const {
    dndProps,
    dragging,
    keyboardDrag,
    dragOverId,
    keyboardToggle,
    keyboardMove,
    keyboardCancel,
  } = reorder;
  const {
    partsToken,
    requestDelete,
    setSongLead,
    addPart,
    editBlock,
    addQuick,
  } = actions;
  // Section totals under each header and the activities still without somebody
  // in charge («Faltan N responsables»); Alabanza's shared leader counts as covered.
  const sectionTotalsByKey = useMemo(
    () => sectionTotals(snapshot.blocks),
    [snapshot.blocks],
  );
  // Without a catalog (a rehearsal) the usual team names decide.
  const tones = useMemo(
    () => (catalog.teams.length ? toneNames(catalog.teams) : null),
    [catalog.teams],
  );
  const toComplete = blocksToComplete(snapshot.blocks, coveredByWorship);
  const missingLabel = missingResponsiblesLabel(toComplete.length);
  const [completeStep, setCompleteStep] = useState(0);
  const goToComplete = () => {
    const target = toComplete[completeStep % toComplete.length];
    if (!target) return;
    setCompleteStep((n) => n + 1);
    const row = document.querySelector<HTMLElement>(
      `[data-drag-key="${target.clientKey}"]`,
    );
    row?.scrollIntoView({ block: "center" });
    // Straight to «Personas»: that is where who is in charge gets chosen.
    pickPeople(target.clientKey);
  };
  const pickPeople = (key: string) => {
    if (mobile) openEdit(key, "personas");
    else selectBlock(key, "personas");
  };
  // Under the message when the list is empty, at its foot otherwise.
  const addBlocks = (
    <div className="editor-add">
      <QuickAdd
        types={catalog.blockTypes}
        busy={busy}
        onAdd={addQuick}
        onMore={() => openSheet(null)}
      />
    </div>
  );
  return (
    <section className="panel timeline-panel">
      <div className="section-title">
        <h2>Actividades</h2>
        <div className="editor-add-actions desktop-editor-control">
          <Button type="button" disabled={busy} onClick={() => openSheet(null)}>
            <Plus size={18} />
            Agregar
          </Button>
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite" aria-atomic="true">
        {keyboardDrag
          ? `Moviendo ${snapshot.blocks.find((block) => block.clientKey === keyboardDrag.key)?.name}. Destino: posición ${keyboardDrag.target + 1} de ${snapshot.blocks.length}. Espacio confirma; Escape cancela.`
          : ""}
      </p>
      <TeamTonesProvider tones={tones}>
        <DndContext id="editor-blocks" {...dndProps}>
          <SortableContext
            items={snapshot.blocks.map((b) => b.clientKey)}
            strategy={verticalListSortingStrategy}
          >
            {toComplete.length > 0 && (
              <button
                type="button"
                className="editor-to-complete"
                onClick={goToComplete}
              >
                <span>{missingLabel}</span>
                <ChevronRight size={18} aria-hidden="true" />
              </button>
            )}
            <ol
              className="editor-timeline"
              data-dragging={dragging || undefined}
              data-drag-over={
                keyboardDrag
                  ? snapshot.blocks[keyboardDrag.target]?.clientKey
                  : (dragOverId ?? undefined)
              }
            >
              {snapshot.blocks.map((b, index) => (
                <Fragment key={b.clientKey}>
                  <SortableBlock
                    block={b}
                    onDelete={() => requestDelete(b.clientKey)}
                    typeName={
                      catalog.blockTypes.find(
                        (type) => type.id === b.blockTypeId,
                      )?.name
                    }
                    people={catalog.people}
                    teams={catalog.teams}
                    songs={catalog.songs}
                    onSongLead={(songId, personId) =>
                      setSongLead(b.clientKey, songId, personId)
                    }
                    onAddPart={() => addPart(b.clientKey)}
                    sectionTotal={sectionTotalsByKey.get(b.clientKey)}
                    onDuration={(seconds) =>
                      editBlock(b.clientKey, { durationSeconds: seconds })
                    }
                    partsOpenToken={
                      partsToken?.key === b.clientKey ? partsToken.n : 0
                    }
                    time={times[index]}
                    index={index}
                    count={snapshot.blocks.length}
                    selected={selected === b.clientKey}
                    busy={busy}
                    keyboardActive={keyboardDrag?.key === b.clientKey}
                    keyboardTarget={
                      keyboardDrag
                        ? keyboardDrag.target === index
                        : dragOverId === b.clientKey
                    }
                    onKeyboardToggle={() => keyboardToggle(b.clientKey)}
                    onKeyboardMove={(offset) =>
                      keyboardMove(b.clientKey, offset)
                    }
                    onKeyboardCancel={keyboardCancel}
                    onSelect={() => {
                      if (mobile) openEdit(b.clientKey);
                      else selectBlock(b.clientKey);
                    }}
                    onPickPeople={() => pickPeople(b.clientKey)}
                    onMove={(offset) => void move(b.clientKey, offset)}
                  />
                  {index < snapshot.blocks.length - 1 && (
                    <li className="editor-insert-row">
                      <button
                        type="button"
                        disabled={busy}
                        aria-label={`Agregar después de ${b.name}`}
                        onClick={() => openSheet(index + 1)}
                      >
                        <Plus size={16} aria-hidden="true" />
                        <span className="visually-hidden">Agregar aquí</span>
                      </button>
                    </li>
                  )}
                </Fragment>
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      </TeamTonesProvider>
      {mobile && snapshot.blocks.length > 0 && (
        <p className="editor-end-forecast">
          <Clock size={18} aria-hidden="true" />
          {endForecast}
        </p>
      )}
      {snapshot.blocks.length ? (
        addBlocks
      ) : (
        <EmptyState
          title="Todavía no hay actividades"
          hint="Agregá la primera de la reunión."
          action={addBlocks}
        />
      )}
      <details className="page-help">
        <summary>Cómo funciona</summary>
        <dl className="facts">
          <dt>Mover</dt>
          <dd>
            Arrastrá la manija <MoveIcon size={16} className="drag-help-icon" />
            , o con teclado Espacio y flechas. Tocar una actividad abre el
            detalle.
          </dd>
          <dt>Borrador</dt>
          <dd>
            Lo que guardás queda en borrador; la reunión publicada no cambia
            hasta que se publique.
          </dd>
        </dl>
      </details>
    </section>
  );
}
