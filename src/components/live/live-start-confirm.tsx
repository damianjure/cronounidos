"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// F15A: the missing answers sit next to «Confirmar inicio», where the decision
// is taken, not only in the banner above the columns.
export function LiveStartConfirm({
  summary,
  answersHref,
  disabled,
  onCancel,
  onConfirm,
}: {
  summary: string | null;
  answersHref: string;
  disabled: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <>
      {summary && (
        <p role="status" className="live-start-pending">
          Antes de empezar: {summary}.{" "}
          <Link href={answersHref} className="link-action">
            Ver respuestas
          </Link>
        </p>
      )}
      <Button variant="outline" onClick={onCancel}>
        Cancelar
      </Button>
      <Button disabled={disabled} onClick={onConfirm}>
        Confirmar inicio
      </Button>
    </>
  );
}
