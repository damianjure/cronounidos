"use client";
import type { useFormFeedback } from "@/components/form-feedback";
import type { CatalogItem } from "@/lib/editor/model";

/** «Más opciones»: type, template and series of the new meeting. */
export function NewMeetingOptions({
  fieldError,
  fieldErrors,
  input,
  pending,
  series,
  templateId,
  templates,
  types,
}: {
  fieldError: ReturnType<typeof useFormFeedback>["error"];
  fieldErrors?: Record<string, string>;
  input: (
    name: string,
  ) => React.ComponentProps<"input"> & React.ComponentProps<"select">;
  pending: boolean;
  series: CatalogItem[];
  templateId: string;
  templates: CatalogItem[];
  types: CatalogItem[];
}) {
  return (
    <details
      className="page-help"
      open={
        ["meetingTypeId", "templateId", "seriesName"].some(
          (k) => fieldErrors?.[k],
        ) || undefined
      }
    >
      <summary>Más opciones</summary>
      <div className="field-grid">
        {/* A selector with only «Sin …» says nothing: it appears
                        when there is something to choose (V2 E13 · S6). */}
        {[
          ["meetingTypeId", "Tipo", types],
          ["templateId", "Plantilla", templates],
        ]
          .filter(([, , items]) => (items as CatalogItem[]).length > 0)
          .map(([name, label, items]) => (
            <label className="field" key={name as string}>
              {label as string}
              <select
                aria-label={String(label)}
                name={name as string}
                {...input(String(name))}
              >
                <option value="">Sin {String(label).toLowerCase()}</option>
                {(items as CatalogItem[]).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {fieldError(String(name))}
            </label>
          ))}
        {templateId && (
          <fieldset className="field">
            <legend>Indicaciones de la plantilla</legend>
            <label>
              <input
                type="radio"
                name="indications"
                value="copy"
                defaultChecked
                disabled={pending}
              />{" "}
              Copiarlas
            </label>
            <label>
              <input
                type="radio"
                name="indications"
                value="empty"
                disabled={pending}
              />{" "}
              Empezar vacías
            </label>
          </fieldset>
        )}
        <label className="field">
          Nombre de la serie (opcional)
          <input
            aria-label="Nombre de la serie"
            name="seriesName"
            list="series-names"
            maxLength={120}
            autoComplete="off"
            {...input("seriesName")}
            autoCapitalize="words"
          />
          <datalist id="series-names">
            {series.map((item) => (
              <option key={item.id} value={item.name} />
            ))}
          </datalist>
          {fieldError("seriesName")}
        </label>
      </div>
    </details>
  );
}
