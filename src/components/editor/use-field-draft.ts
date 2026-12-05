"use client";
import { useState } from "react";
import {
  emptyFieldDraft,
  hasPendingField,
  parseFieldDraft,
  type FieldDraft,
} from "@/lib/editor/field-draft";
import type { FieldDefinition } from "@/lib/editor/model";

/** Estado y validación del mini-formulario «agregar campo». */
export function useFieldDraft() {
  const [draft, setDraft] = useState<FieldDraft>(emptyFieldDraft);
  const [error, setError] = useState("");
  const set = (patch: Partial<FieldDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));
  /** Devuelve el campo válido (y limpia el borrador) o `null` con el error. */
  const submit = (
    existing: readonly FieldDefinition[],
  ): FieldDefinition | null => {
    const result = parseFieldDraft(draft, existing);
    if (!result.ok) {
      setError(result.message);
      return null;
    }
    setDraft(emptyFieldDraft);
    setError("");
    return result.field;
  };
  /**
   * For a form that saves the whole list: refuses to continue while a typed
   * field is still outside it.
   */
  const blockPending = (): boolean => {
    if (!hasPendingField(draft)) return false;
    setError(
      "Falta agregar el campo: tocá «Agregar campo al tipo» o borrá lo escrito.",
    );
    return true;
  };
  return { draft, set, error, submit, blockPending };
}
