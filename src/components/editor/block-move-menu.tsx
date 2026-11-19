"use client";
import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

// Keyboard and assistive alternative to dragging: «Subir» / «Bajar» live in a
// menu opened from the block, so the row only carries the drag handle. A
// data-menu <details> inherits Escape, outside-click and back-button closing
// from MenuDismiss.
/** What a screen reader hears after a move: the new 1-based position. */
export function moveAnnouncement(
  name: string,
  index: number,
  offset: number,
  count: number,
) {
  return `${name}: posición ${index + offset + 1} de ${count}`;
}

export function BlockMoveMenu({
  name,
  index,
  count,
  onMove,
}: {
  name: string;
  index: number;
  count: number;
  onMove: (offset: number) => void;
}) {
  const summaryId = useId();
  const [announcement, setAnnouncement] = useState("");
  if (count <= 1) return null;
  const move = (offset: number, target: HTMLElement) => {
    target.closest("details")?.removeAttribute("open");
    setAnnouncement(moveAnnouncement(name, index, offset, count));
    onMove(offset);
    // The row re-renders in its new place: focus the summary again once it
    // settled, so the keyboard keeps its position instead of falling to <body>.
    window.requestAnimationFrame(() =>
      window.requestAnimationFrame(() =>
        document.getElementById(summaryId)?.focus({ preventScroll: false }),
      ),
    );
  };
  return (
    <>
      <details className="overflow-menu block-move-menu" data-menu>
        <summary id={summaryId} aria-label={`Mover ${name}`}>
          <ArrowUpDown aria-hidden="true" size={18} />
        </summary>
        <div className="overflow-menu-panel">
          <button
            type="button"
            disabled={index === 0}
            aria-label={`Mover ${name} arriba`}
            onClick={(e) => move(-1, e.currentTarget)}
          >
            <ArrowUp aria-hidden="true" size={18} /> Subir
          </button>
          <button
            type="button"
            disabled={index === count - 1}
            aria-label={`Mover ${name} abajo`}
            onClick={(e) => move(1, e.currentTarget)}
          >
            <ArrowDown aria-hidden="true" size={18} /> Bajar
          </button>
        </div>
      </details>
      <span className="visually-hidden" role="status">
        {announcement}
      </span>
    </>
  );
}
