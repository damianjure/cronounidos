"use client";
import { useId } from "react";
import { Button } from "@/components/ui/button";
import type { EditorBlock, FieldDefinition } from "@/lib/editor/model";
import { hasPendingField } from "@/lib/editor/field-draft";
import { useFieldDraft } from "./use-field-draft";
import { useReportPendingField } from "./use-pending-fields";
export function CustomFields({
  schema,
  values,
  onSchema,
  onValues,
  disabled,
  allowSchemaEditing = true,
}: {
  schema: FieldDefinition[];
  values: EditorBlock["customFields"];
  onSchema: (s: FieldDefinition[]) => void;
  onValues: (v: EditorBlock["customFields"]) => void;
  disabled: boolean;
  allowSchemaEditing?: boolean;
}) {
  const { draft, set, error, submit } = useFieldDraft();
  useReportPendingField(useId(), hasPendingField(draft));
  return (
    <fieldset disabled={disabled} className="editor-fields">
      <legend>Campos de esta actividad</legend>
      {schema.map((f) => (
        <label className="field" key={f.key}>
          {f.label}
          {f.type === "checkbox" ? (
            <input
              type="checkbox"
              checked={values[f.key] === true}
              onChange={(e) =>
                onValues({ ...values, [f.key]: e.target.checked })
              }
            />
          ) : f.type === "select" ? (
            <select
              value={String(values[f.key] ?? "")}
              onChange={(e) => onValues({ ...values, [f.key]: e.target.value })}
            >
              <option value="">Sin seleccionar</option>
              {f.options?.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          ) : (
            <input
              type={
                f.type === "number"
                  ? "number"
                  : f.type === "date"
                    ? "date"
                    : f.type === "url"
                      ? "url"
                      : "text"
              }
              value={String(values[f.key] ?? "")}
              onChange={(e) =>
                onValues({
                  ...values,
                  [f.key]:
                    f.type === "number"
                      ? e.target.value === ""
                        ? null
                        : Number(e.target.value)
                      : e.target.value,
                })
              }
            />
          )}
        </label>
      ))}
      {allowSchemaEditing && (
        <details>
          <summary>Agregar campo personalizado</summary>
          <div className="field-grid">
            <label className="field">
              Identificador
              <input
                value={draft.key}
                onChange={(e) => set({ key: e.target.value })}
                placeholder="ejemplo_campo"
              />
            </label>
            <label className="field">
              Etiqueta
              <input
                value={draft.label}
                onChange={(e) => set({ label: e.target.value })}
              />
            </label>
            <label className="field">
              Tipo
              <select
                value={draft.type}
                onChange={(e) =>
                  set({ type: e.target.value as FieldDefinition["type"] })
                }
              >
                {[
                  ["text", "Texto"],
                  ["number", "Número"],
                  ["url", "Enlace HTTPS"],
                  ["date", "Fecha"],
                  ["select", "Selección"],
                  ["checkbox", "Casilla"],
                ].map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            {draft.type === "select" && (
              <label className="field">
                Opciones, separadas por coma
                <input
                  value={draft.options}
                  onChange={(e) => set({ options: e.target.value })}
                />
              </label>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              const field = submit(schema);
              if (field) onSchema([...schema, field]);
            }}
          >
            Agregar campo
          </Button>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </details>
      )}
    </fieldset>
  );
}
