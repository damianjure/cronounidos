"use client";
import { useLinkStatus } from "next/link";
import { createPortal } from "react-dom";
export function LinkProgress() {
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return createPortal(
    <div className="route-progress" role="status" aria-label="Cargando página">
      <span className="sr-only">Cargando página</span>
      <span className="route-progress-track" aria-hidden="true" />
    </div>,
    document.body,
  );
}
