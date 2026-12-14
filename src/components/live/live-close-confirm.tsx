"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";

// The box lives here so each place that offers the closing has its own, and it
// starts unchecked every time that place is opened again.
export function LiveCloseConfirm({
  disabled,
  onConfirm,
}: {
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [acknowledged, setAcknowledged] = useState(false);
  return (
    <>
      <label className="live-close-confirm">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
        />{" "}
        Confirmo el cierre definitivo de la reunión.
      </label>
      <Button
        variant="outline"
        disabled={disabled || !acknowledged}
        onClick={onConfirm}
      >
        Cerrar reunión definitivamente
      </Button>
    </>
  );
}
