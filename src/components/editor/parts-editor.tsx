"use client";

import { minutesLabel } from "@/lib/live/model";
import { Button } from "@/components/ui/button";
import { offerable, type Catalog, type EditorBlock } from "@/lib/editor/model";
import { NoNotice, type Conduct } from "./no-notice";
import {
  PREDEFINED_BLOCKS,
  mergeParts,
  splitIntoParts,
  withPartsDuration,
} from "@/lib/program/parts";

type Item = { id: string; name: string };
type Part = EditorBlock["parts"][number];

// Predefined blocks (U6): Bautismo and Santa Cena are public, the rest internal.
export function PredefinedBlockMenu({
  disabled,
  onAdd,
  templates = [],
  onAddTemplate,
}: {
  disabled: boolean;
  onAdd: (key: string) => void;
  templates?: { id: string; name: string }[];
  onAddTemplate?: (id: string) => void;
}) {
  return (
    <label className="predefined-block">
      <span className="visually-hidden">Actividad predefinida</span>
      <select
        disabled={disabled}
        value=""
        onChange={(e) => {
          const value = e.target.value;
          if (!value) return;
          if (value.startsWith("template:")) onAddTemplate?.(value.slice(9));
          else onAdd(value);
        }}
      >
        <option value="">Actividad predefinida…</option>
        {PREDEFINED_BLOCKS.map((b) => (
          <option key={b.key} value={b.key}>
            {b.name} · {b.visibility === "public" ? "público" : "interno"}
          </option>
        ))}
        {templates.map((t) => (
          <option key={t.id} value={`template:${t.id}`}>
            {t.name} · plantilla propia
          </option>
        ))}
      </select>
    </label>
  );
}

// «Dividir en partes»: ordered, sequential parts with person, duration, note
// and one indication per area. Not the parallel sub-activities.
export function PartsEditor({
  block,
  teams,
  people,
  conduct,
  busy,
  onChange,
}: {
  block: EditorBlock;
  teams: Item[];
  people: Catalog["people"];
  conduct: Conduct;
  busy: boolean;
  onChange: (patch: Partial<EditorBlock>) => void;
}) {
  const apply = (parts: Part[]) =>
    onChange(withPartsDuration({ ...block, parts }));
  const edit = (index: number, patch: Partial<Part>) =>
    apply(block.parts.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  const move = (index: number, to: number) => {
    if (to < 0 || to >= block.parts.length) return;
    const next = [...block.parts];
    [next[index], next[to]] = [next[to], next[index]];
    apply(next);
  };
  if (!block.parts.length)
    return (
      <div className="editor-parts">
        <Button
          type="button"
          variant="outline"
          disabled={busy || block.kind === "free"}
          onClick={() => onChange(splitIntoParts(block))}
        >
          Dividir en partes
        </Button>
        <p className="muted">
          Las partes van una después de otra. No son actividades en simultáneo.
        </p>
      </div>
    );
  return (
    <div className="editor-parts">
      <h3>Partes de la actividad</h3>
      <ol>
        {block.parts.map((p, i) => (
          <li key={p.clientKey}>
            <fieldset disabled={busy}>
              <legend>Parte {i + 1}</legend>
              <label className="field">
                Título
                <input
                  value={p.title}
                  maxLength={200}
                  onChange={(e) => edit(i, { title: e.target.value })}
                />
              </label>
              <label className="field">
                Minutos
                <input
                  type="number"
                  min={0}
                  max={1440}
                  value={Math.round(p.durationSeconds / 60)}
                  onChange={(e) =>
                    edit(i, {
                      durationSeconds:
                        // EDIT-15: whole minutes, so what is saved is what the field shows.
                        Math.max(
                          0,
                          Math.min(
                            1440,
                            Math.round(Number(e.target.value) || 0),
                          ),
                        ) * 60,
                    })
                  }
                />
              </label>
              <label className="field">
                Persona
                <select
                  value={p.personId ?? ""}
                  onChange={(e) =>
                    edit(i, { personId: e.target.value || null })
                  }
                >
                  <option value="">Sin persona</option>
                  {offerable(people, [p.personId]).map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.name}
                    </option>
                  ))}
                </select>
              </label>
              <NoNotice
                personId={p.personId}
                by="esta parte"
                people={people}
                conduct={conduct}
                disabled={busy}
              />
              <label className="field">
                Nota
                <input
                  value={p.note}
                  maxLength={500}
                  onChange={(e) => edit(i, { note: e.target.value })}
                />
              </label>
              <details>
                <summary>Indicación por equipo</summary>
                {teams.map((t) => (
                  <label className="field" key={t.id}>
                    {t.name}
                    <input
                      value={p.areaNotes[t.id] ?? ""}
                      maxLength={140}
                      onChange={(e) =>
                        edit(i, {
                          areaNotes: { ...p.areaNotes, [t.id]: e.target.value },
                        })
                      }
                    />
                  </label>
                ))}
              </details>
              <div className="editor-toolbar">
                <Button
                  type="button"
                  variant="outline"
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                >
                  Subir parte
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={i === block.parts.length - 1}
                  onClick={() => move(i, i + 1)}
                >
                  Bajar parte
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={block.parts.length === 1}
                  onClick={() => apply(block.parts.filter((_, j) => j !== i))}
                >
                  Quitar parte
                </Button>
              </div>
            </fieldset>
          </li>
        ))}
      </ol>
      <div className="editor-toolbar">
        <Button
          type="button"
          variant="outline"
          disabled={busy || block.parts.length >= 30}
          onClick={() =>
            apply([
              ...block.parts,
              {
                clientKey: crypto.randomUUID(),
                title: `Parte ${block.parts.length + 1}`,
                personId: null,
                durationSeconds: 60,
                note: "",
                areaNotes: {},
              },
            ])
          }
        >
          Agregar parte
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => onChange(mergeParts(block))}
        >
          Volver a actividad simple
        </Button>
      </div>
      <p className="muted">
        La duración de la actividad es la suma de sus partes (
        {minutesLabel(block.durationSeconds)}).
      </p>
    </div>
  );
}
