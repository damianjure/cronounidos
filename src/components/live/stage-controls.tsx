"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronUp } from "lucide-react";

// The stage faces the room: the action that ends the activity stays folded
// away until someone asks for it, and it starts folded on every entry because
// the stage dialog is unmounted whenever it is closed.
export function StageControls({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className="live-stage-actions">
      <button
        type="button"
        className="live-stage-toggle"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((value) => !value)}
      >
        Controles
        <ChevronUp aria-hidden="true" size={20} data-open={open || undefined} />
      </button>
      {open && <div id={panel}>{children}</div>}
    </div>
  );
}
