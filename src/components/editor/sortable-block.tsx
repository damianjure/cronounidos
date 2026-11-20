"use client";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRef, useState } from "react";
import { GripVertical } from "lucide-react";
import { BlockIcon } from "./block-icon";
import { BlockMoveMenu } from "./block-move-menu";
import {
  isFreeBlock,
  isHeaderBlock,
  type EditorBlock,
} from "@/lib/editor/model";
import { swipeReveal } from "@/lib/editor/swipe";
import { countLabel, rowPeople } from "@/lib/editor/presentation";
/** True when the focused element has the on-screen keyboard open. */
export function shouldBlurBeforeDrag(active: Element | null): boolean {
  if (!active) return false;
  const tag = active.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    (active as HTMLElement).isContentEditable === true
  );
}

type DragHandler = (event: unknown) => void;
// dnd-kit's MouseSensor / TouchSensor (and PointerSensor) press handlers.
const PRESS_HANDLERS = ["onPointerDown", "onMouseDown", "onTouchStart"];

/**
 * Wraps dnd-kit's press handlers so `beforeDrag` runs first and the original
 * handler still runs in the same gesture: the drag starts as the keyboard
 * closes. Anything else (keyboard handlers) passes through untouched.
 */
export function composeDragListeners<
  L extends Record<string, DragHandler | undefined>,
>(listeners: L | undefined, beforeDrag: (event: unknown) => void): L {
  const composed: Record<string, DragHandler | undefined> = {};
  for (const [key, handler] of Object.entries(listeners ?? {})) {
    composed[key] =
      handler && PRESS_HANDLERS.includes(key)
        ? (event) => {
            beforeDrag(event);
            handler(event);
          }
        : handler;
  }
  return composed as L;
}

export function SortableBlock({
  block,
  typeName,
  people,
  time,
  index,
  count,
  selected,
  busy,
  keyboardActive,
  keyboardTarget,
  onKeyboardToggle,
  onKeyboardMove,
  onKeyboardCancel,
  onSelect,
  onDelete,
  onMove,
  onDuration,
  onFocusDuration,
  onBlurDuration,
}: {
  block: EditorBlock;
  typeName?: string;
  people: { id: string; name: string }[];
  time: { label: string; dayOffset: number };
  index: number;
  count: number;
  selected: boolean;
  busy: boolean;
  keyboardActive: boolean;
  keyboardTarget: boolean;
  onKeyboardToggle: () => void;
  onKeyboardMove: (offset: number) => void;
  onKeyboardCancel: () => void;
  onSelect: () => void;
  /** Asks to delete; the editor decides whether to confirm first. */
  onDelete?: () => void;
  onMove: (offset: number) => void;
  onDuration: (seconds: number) => void;
  onFocusDuration: () => void;
  onBlurDuration: () => void;
}) {
  const {
    setNodeRef,
    setActivatorNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: block.clientKey });
  // Pressing the handle with a field focused closes the keyboard first, then
  // the original dnd-kit handler starts the drag (F3-20).
  const dragListeners = composeDragListeners(
    listeners as Record<string, DragHandler> | undefined,
    () => {
      const focused = document.activeElement;
      if (shouldBlurBeforeDrag(focused)) (focused as HTMLElement).blur();
    },
  );
  // Horizontal swipe to the left reveals «Eliminar»; the gesture alone never
  // deletes. Vertical movement is left to the page scroll.
  const [revealed, setRevealed] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const free = isFreeBlock(block);
  const header = isHeaderBlock(block);
  const who = rowPeople(block, people);
  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition: transition,
      }}
      data-drag-key={block.clientKey}
      data-swiped={revealed || undefined}
      onPointerDown={(event) => {
        if (!onDelete) return;
        if (event.pointerType === "mouse") return;
        swipe.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={(event) => {
        const start = swipe.current;
        swipe.current = null;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        const decision = swipeReveal(dx, dy);
        if (decision !== "none") setRevealed(decision === "reveal");
      }}
      onPointerCancel={() => {
        swipe.current = null;
      }}
      data-dragging={isDragging || undefined}
      className={`editor-block ${free ? "is-free" : ""} ${header ? "is-header" : ""} ${selected ? "selected" : ""} ${keyboardTarget ? "keyboard-target" : ""}`}
    >
      <button
        ref={setActivatorNodeRef}
        className="drag-handle icon-button"
        aria-label={`Arrastrar ${block.name}`}
        {...attributes}
        {...dragListeners}
        aria-pressed={keyboardActive}
        onKeyDown={(event) => {
          if (event.code === "Space" || event.code === "Enter") {
            event.preventDefault();
            onKeyboardToggle();
          } else if (
            keyboardActive &&
            (event.code === "ArrowDown" || event.code === "ArrowUp")
          ) {
            event.preventDefault();
            onKeyboardMove(event.code === "ArrowDown" ? 1 : -1);
          } else if (keyboardActive && event.code === "Escape") {
            event.preventDefault();
            onKeyboardCancel();
          }
        }}
      >
        <GripVertical size={21} />
      </button>
      <span className="planned-time">
        {time.label}
        {time.dayOffset > 0 && (
          <small>
            +{time.dayOffset} día{time.dayOffset > 1 ? "s" : ""}
          </small>
        )}
      </span>
      <button
        type="button"
        className="block-select"
        aria-pressed={selected}
        aria-describedby={`${block.clientKey}-meta`}
        title={block.name}
        onClick={onSelect}
      >
        {header ? (
          <span className="block-name-line">
            <strong>
              <span className="free-label">SECCIÓN</span> · {block.name}
            </strong>
          </span>
        ) : free ? (
          <span className="block-name-line">
            <strong>
              <span className="free-label">LIBRE</span> · {block.name}
            </strong>
          </span>
        ) : (
          <span className="block-name-line">
            <BlockIcon name={typeName ?? block.name} />
            <strong>{block.name}</strong>
          </span>
        )}
      </button>
      {/* Second line: secondary facts; pointer-only shortcut to the select
          button, which already describes itself with this text. */}
      <span
        id={`${block.clientKey}-meta`}
        className="block-meta"
        onClick={onSelect}
      >
        <small className="block-meta-line">
          {header ? (
            "Sin tiempo"
          ) : free ? (
            "Sin actividad"
          ) : (
            <>
              {block.subactivities.length > 0 && (
                <>
                  {countLabel(
                    block.subactivities.length,
                    "paralela",
                    "paralelas",
                  )}
                  {" · "}
                </>
              )}
              <span
                className={`block-people${who.empty ? " block-people-empty" : ""}`}
                title={who.empty ? undefined : who.full}
                aria-hidden={who.empty ? undefined : "true"}
              >
                {who.visible}
              </span>
              {!who.empty && (
                <span className="visually-hidden">
                  Responsables: {who.full}
                </span>
              )}
            </>
          )}
          {block.visibility === "internal" ? " · Interna" : ""}
        </small>
        {block.resourceIds.length > 0 && (
          <small>
            {countLabel(block.resourceIds.length, "recurso", "recursos")}
          </small>
        )}
      </span>
      {header ? (
        <span className="duration-field" aria-hidden="true" />
      ) : (
        <label className="duration-field">
          <span className="visually-hidden">
            Duración de {block.name}, minutos
          </span>
          <input
            aria-label={`Duración de ${block.name}, minutos`}
            type="number"
            min={0}
            max={1440}
            step={0.5}
            value={block.durationSeconds / 60}
            disabled={busy}
            onFocus={onFocusDuration}
            onChange={(e) =>
              onDuration(Math.round(Number(e.target.value) * 60))
            }
            onBlur={onBlurDuration}
          />
          <span>min</span>
        </label>
      )}
      <BlockMoveMenu
        name={block.name}
        index={index}
        count={count}
        onMove={onMove}
      />
      {revealed && (
        <div className="swipe-actions">
          <button
            type="button"
            className="swipe-delete"
            disabled={busy}
            aria-label={`Eliminar ${block.name}`}
            onClick={() => {
              setRevealed(false);
              onDelete?.();
            }}
          >
            Eliminar
          </button>
          <button
            type="button"
            className="swipe-cancel"
            onClick={() => setRevealed(false)}
          >
            Cancelar
          </button>
        </div>
      )}
    </li>
  );
}
