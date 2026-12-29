"use client";
import type { EditorBlock, FieldDefinition } from "@/lib/editor/model";

/**
 * Fills in the fields an activity already has. Which fields there are is
 * decided only in Ajustes, on the activity's type.
 */
export function CustomFields({
  schema,
  values,
  onValues,
  disabled,
}: {
  schema: FieldDefinition[];
  values: EditorBlock["customFields"];
  onValues: (v: EditorBlock["customFields"]) => void;
  disabled: boolean;
}) {
  if (!schema.length) return null;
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
    </fieldset>
  );
}
