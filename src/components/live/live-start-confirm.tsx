"use client";
import { Button } from "@/components/ui/button";

// The answers still missing are in the notice under the header: not repeated here.
export function LiveStartConfirm({
  disabled,
  onCancel,
  onConfirm,
}: {
  disabled: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <>
      <Button variant="outline" onClick={onCancel}>
        Cancelar
      </Button>
      <Button disabled={disabled} onClick={onConfirm}>
        Confirmar inicio
      </Button>
    </>
  );
}
