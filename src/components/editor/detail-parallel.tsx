"use client";
import { Button } from "@/components/ui/button";
import { offerable, type Catalog, type EditorBlock } from "@/lib/editor/model";
import { CustomFields } from "./custom-fields";

/** «Actividades en simultáneo», inside «Más». */
export function DetailParallel({
  active,
  busy,
  catalog,
  edit,
  editSub,
}: {
  active: EditorBlock;
  busy: boolean;
  catalog: Catalog;
  edit: (patch: Partial<EditorBlock>) => void;
  editSub: (
    index: number,
    patch: Partial<EditorBlock["subactivities"][number]>,
  ) => void;
}) {
  return (
    <details
      className="editor-choices"
      key={active.clientKey}
      open={active.subactivities.length > 0}
    >
      <summary>
        Actividades en simultáneo ({active.subactivities.length})
      </summary>
      {active.subactivities.map((s, i) => (
        <fieldset
          className="editor-fields parallel-activity"
          disabled={busy}
          key={s.clientKey}
        >
          <label className="field">
            Nombre de la actividad en simultáneo
            <input
              value={s.title}
              onChange={(e) => editSub(i, { title: e.target.value })}
            />
          </label>
          <div className="field-grid">
            <label className="field">
              Comienza (segundos desde el inicio de la actividad)
              <input
                type="number"
                min={0}
                value={s.offsetSeconds}
                onChange={(e) =>
                  editSub(i, {
                    offsetSeconds: Number(e.target.value),
                  })
                }
              />
            </label>
            <label className="field">
              Duración (segundos)
              <input
                type="number"
                min={0}
                value={s.durationSeconds}
                onChange={(e) =>
                  editSub(i, {
                    durationSeconds: Number(e.target.value),
                  })
                }
              />
            </label>
          </div>
          <label className="field">
            Equipo de la actividad en simultáneo
            <select
              value={s.teamId ?? ""}
              onChange={(e) => editSub(i, { teamId: e.target.value || null })}
            >
              <option value="">Heredar equipo principal</option>
              {catalog.teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Responsable de la actividad en simultáneo
            <select
              value={s.personId ?? ""}
              onChange={(event) =>
                editSub(i, {
                  personId: event.target.value || null,
                })
              }
            >
              <option value="">Sin responsable</option>
              {offerable(catalog.people, [s.personId]).map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Notas de la actividad en simultáneo
            <textarea
              value={s.notes}
              rows={2}
              onChange={(e) => editSub(i, { notes: e.target.value })}
            />
          </label>
          <CustomFields
            schema={s.fieldSchema}
            values={s.customFields}
            disabled={busy}
            onSchema={(fieldSchema) => editSub(i, { fieldSchema })}
            onValues={(customFields) => editSub(i, { customFields })}
          />
          <Button
            variant="ghost"
            onClick={() =>
              edit({
                subactivities: active.subactivities.filter((_, j) => i !== j),
              })
            }
          >
            Quitar actividad en simultáneo
          </Button>
        </fieldset>
      ))}
      <Button
        disabled={busy}
        variant="outline"
        onClick={() =>
          edit({
            subactivities: [
              ...active.subactivities,
              {
                clientKey: crypto.randomUUID(),
                title: "Nueva actividad en simultáneo",
                teamId: null,
                personId: null,
                offsetSeconds: 0,
                durationSeconds: Math.min(60, active.durationSeconds),
                notes: "",
                fieldSchema: [],
                customFields: {},
              },
            ],
          })
        }
      >
        Agregar actividad en simultáneo
      </Button>
      <p className="muted">
        Las actividades en simultáneo no desplazan el cronograma principal.
      </p>
    </details>
  );
}
