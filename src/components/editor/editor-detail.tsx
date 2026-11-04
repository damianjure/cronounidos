"use client";
import type { ReactNode } from "react";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { Button } from "@/components/ui/button";
export function EditorDetail({
  mobile,
  open,
  busy,
  error,
  title,
  subtitle,
  onClose,
  onSave,
  children,
}: {
  mobile: boolean;
  open: boolean;
  busy: boolean;
  error: string;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onSave: () => Promise<void>;
  children: ReactNode;
}) {
  if (!mobile) return children;
  if (!open) return null;
  return (
    <DetailSheet
      title={title}
      subtitle={subtitle}
      label="Editar actividad"
      frameKey="editar-actividad"
      onClose={onClose}
      footer={
        <>
          <Button disabled={busy} variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button disabled={busy} onClick={() => void onSave()}>
            Guardar actividad
          </Button>
        </>
      }
    >
      {children}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
    </DetailSheet>
  );
}
