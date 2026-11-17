"use client";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useRef, useState } from "react";
import { GripVertical, ArrowUp, ArrowDown } from "lucide-react";
import { BlockIcon } from "./block-icon";
import {
  isFreeBlock,
  isHeaderBlock,
  type EditorBlock,
} from "@/lib/editor/model";
import { swipeReveal } from "@/lib/editor/swipe";
import { countLabel, rowPeople } from "@/lib/editor/presentation";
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
        {...listeners}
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
      <div className="move-actions">
        <button
          className="icon-button"
          disabled={index === 0}
          aria-label={`Mover ${block.name} arriba`}
          onClick={() => onMove(-1)}
        >
          <ArrowUp size={18} />
        </button>
        <button
          className="icon-button"
          disabled={index === count - 1}
          aria-label={`Mover ${block.name} abajo`}
          onClick={() => onMove(1)}
        >
          <ArrowDown size={18} />
        </button>
      </div>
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
