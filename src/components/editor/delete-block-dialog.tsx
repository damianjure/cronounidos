"use client";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";

/** Explains what deleting an activity takes with it before confirming. */
export function DeleteBlockDialog({
  name,
  lines,
  onCancel,
  onConfirm,
}: {
  name: string;
  lines: string[];
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="block-picker"
      aria-labelledby="delete-block-title"
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
    >
      <h2 id="delete-block-title">Borrar «{name}»</h2>
      <p>Al borrar esta actividad se quita del borrador con:</p>
      <ul>
        {lines.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
      <p className="muted">
        Podés deshacerlo desde el aviso que aparece después.
      </p>
      <div className="editor-add">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="button" onClick={onConfirm}>
          Borrar
        </Button>
      </div>
    </dialog>
  );
}
