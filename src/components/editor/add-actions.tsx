"use client";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

/** «Agregar actividad / Tiempo libre / Encabezado»: escritorio y celular. */
export function AddActions({
  busy,
  primary = false,
  onActivity,
  onFree,
  onHeader,
}: {
  busy: boolean;
  /** Escritorio: «Agregar actividad» va con el estilo principal. */
  primary?: boolean;
  onActivity: () => void;
  onFree: () => void;
  onHeader: () => void;
}) {
  return (
    <>
      <Button
        type="button"
        variant={primary ? undefined : "outline"}
        disabled={busy}
        onClick={onActivity}
      >
        <Plus size={18} />
        Agregar actividad
      </Button>
      <Button type="button" variant="outline" disabled={busy} onClick={onFree}>
        <Plus size={18} />
        Tiempo libre
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={onHeader}
      >
        <Plus size={18} />
        Encabezado
      </Button>
    </>
  );
}
