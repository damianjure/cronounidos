"use client";
import type { ReactNode } from "react";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { Button } from "@/components/ui/button";
export function EditorDetail({
  mobile,
  open,
  busy,
  error,
  onClose,
  onSave,
  children,
}: {
  mobile: boolean;
  open: boolean;
  busy: boolean;
  error: string;
  onClose: () => void;
  onSave: () => Promise<void>;
  children: ReactNode;
}) {
  if (!mobile) return children;
  if (!open) return null;
  return (
    <DetailSheet title="Editar actividad" onClose={onClose}>
      {children}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      <div className="editor-toolbar editor-detail-actions">
        <Button disabled={busy} variant="outline" onClick={onClose}>
          Cancelar
        </Button>
        <Button disabled={busy} onClick={() => void onSave()}>
          Guardar actividad
        </Button>
      </div>
    </DetailSheet>
  );
}
