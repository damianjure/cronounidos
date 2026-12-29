"use client";
import { Button } from "@/components/ui/button";
import { offerable, type Catalog, type EditorBlock } from "@/lib/editor/model";
import { CustomFields } from "./custom-fields";
import { MinutesStepper } from "./minutes-stepper";
import { NoNotice, type Conduct } from "./no-notice";

/** «Actividades en simultáneo», inside «Más». */
export function DetailParallel({
  active,
  busy,
  catalog,
  conduct,
  edit,
  editSub,
}: {
  active: EditorBlock;
  busy: boolean;
  catalog: Catalog;
  conduct: Conduct;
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
            {(
              [
                ["Empieza a los", "offsetSeconds"],
                ["Dura", "durationSeconds"],
              ] as const
            ).map(([label, field]) => (
              <div className="field" key={field}>
                <label htmlFor={`${s.clientKey}-${field}`}>
                  {label} (minutos)
                </label>
                <MinutesStepper
                  id={`${s.clientKey}-${field}`}
                  of={label}
                  exact
                  seconds={s[field]}
                  onSeconds={(seconds) => editSub(i, { [field]: seconds })}
                />
              </div>
            ))}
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
          <NoNotice
            personId={s.personId}
            by="esta actividad en simultáneo"
            people={catalog.people}
            conduct={conduct}
            disabled={busy}
          />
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
        Las actividades en simultáneo no desplazan el cronograma principal. No
        aparecen en En vivo.
      </p>
    </details>
  );
}
