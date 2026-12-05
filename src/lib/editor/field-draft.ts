import { fieldDefinition, type FieldDefinition } from "./model";

export type FieldDraft = {
  key: string;
  label: string;
  type: FieldDefinition["type"];
  options: string;
};

export const emptyFieldDraft: FieldDraft = {
  key: "",
  label: "",
  type: "text",
  options: "",
};

/** Something was typed in the add-field inputs and is not in the list yet. */
export function hasPendingField(draft: FieldDraft): boolean {
  return [draft.key, draft.label, draft.options].some((v) => v.trim() !== "");
}

/** Opciones escritas separadas por coma → lista sin vacíos. */
export function parseFieldOptions(raw: string): string[] {
  return raw
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

/**
 * Valida el borrador de «agregar campo» con `fieldDefinition` y contra las
 * claves ya existentes. Lo comparten el editor de tipos y los campos de una
 * actividad.
 */
export function parseFieldDraft(
  draft: FieldDraft,
  existing: readonly FieldDefinition[],
): { ok: true; field: FieldDefinition } | { ok: false; message: string } {
  const parsed = fieldDefinition.safeParse({
    key: draft.key,
    label: draft.label,
    type: draft.type,
    options:
      draft.type === "select" ? parseFieldOptions(draft.options) : undefined,
  });
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }
  if (existing.some((field) => field.key === draft.key)) {
    return { ok: false, message: "El identificador ya existe." };
  }
  return { ok: true, field: parsed.data };
}
