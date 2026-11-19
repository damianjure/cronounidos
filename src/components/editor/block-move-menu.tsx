"use client";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

// Keyboard and assistive alternative to dragging: «Subir» / «Bajar» live in a
// menu opened from the block, so the row only carries the drag handle. A
// data-menu <details> inherits Escape, outside-click and back-button closing
// from MenuDismiss.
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
  const move = (offset: number, target: HTMLElement) => {
    target.closest("details")?.removeAttribute("open");
    onMove(offset);
  };
  return (
    <details className="overflow-menu block-move-menu" data-menu>
      <summary aria-label={`Mover ${name}`}>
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
  );
}
