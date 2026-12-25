"use client";
import { Minus, Plus } from "lucide-react";
import {
  FREE_TIME_NAME,
  HEADER_NAME,
  type Catalog,
  type EditorBlock,
} from "@/lib/editor/model";
import {
  MAX_MINUTES,
  MINUTE_STEP,
  stepMinutes,
} from "@/lib/editor/duration-step";

/** «Datos»: name, minutes, team, visibility and the notes of the activity. */
export function DetailActivityTab({
  active,
  activeFree,
  activeHeader,
  activeLean,
  busy,
  catalog,
  edit,
  hidden,
  minutesId,
  noteFor,
  setNoteFor,
}: {
  active: EditorBlock;
  activeFree: boolean;
  activeHeader: boolean;
  activeLean: boolean;
  busy: boolean;
  catalog: Catalog;
  edit: (patch: Partial<EditorBlock>) => void;
  hidden: boolean;
  minutesId: string;
  /** The activity whose «+ Nota privada» was opened. */
  noteFor: string | null;
  setNoteFor: (key: string) => void;
}) {
  const noteOpen = !!active.notes || noteFor === active.clientKey;
  return (
    <div data-detail-tab="datos" hidden={hidden}>
      <fieldset
        className="editor-fields"
        disabled={busy}
        data-detail-section="activity"
      >
        <div className="name-minutes">
          <label className="field">
            Nombre
            <input
              aria-label={
                activeHeader
                  ? "Nombre del encabezado"
                  : activeFree
                    ? "Nombre (opcional)"
                    : "Nombre de la actividad"
              }
              value={active.name}
              maxLength={200}
              placeholder={
                activeHeader
                  ? HEADER_NAME
                  : activeFree
                    ? FREE_TIME_NAME
                    : undefined
              }
              onChange={(e) => edit({ name: e.target.value })}
              onBlur={(e) => {
                if (activeFree && !e.target.value.trim())
                  edit({ name: FREE_TIME_NAME });
                if (activeHeader && !e.target.value.trim())
                  edit({ name: HEADER_NAME });
              }}
            />
          </label>
          {!activeHeader && (
            <div className="field minutes-field">
              <label htmlFor={minutesId}>Minutos</label>
              <div className="minutes-stepper">
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Quitar ${MINUTE_STEP} minutos`}
                  disabled={active.durationSeconds <= 0}
                  onClick={() =>
                    edit({
                      durationSeconds: stepMinutes(active.durationSeconds, -1),
                    })
                  }
                >
                  <Minus size={18} aria-hidden="true" />
                </button>
                <input
                  id={minutesId}
                  aria-label="Duración (minutos)"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={MAX_MINUTES}
                  step={0.5}
                  value={active.durationSeconds / 60}
                  onChange={(e) =>
                    edit({
                      durationSeconds: Math.round(Number(e.target.value) * 60),
                    })
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Sumar ${MINUTE_STEP} minutos`}
                  disabled={active.durationSeconds >= MAX_MINUTES * 60}
                  onClick={() =>
                    edit({
                      durationSeconds: stepMinutes(active.durationSeconds, 1),
                    })
                  }
                >
                  <Plus size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </div>
        {activeFree && (
          <label>
            <input
              type="checkbox"
              checked={active.visibility === "public"}
              onChange={(e) =>
                edit({
                  visibility: e.target.checked ? "public" : "internal",
                })
              }
            />{" "}
            Mostrar en la agenda pública como «Libre»
          </label>
        )}
        {!activeLean && (
          <>
            <label className="field">
              Equipo principal
              <select
                value={active.teamId ?? ""}
                onChange={(e) => edit({ teamId: e.target.value || null })}
              >
                <option value="">Sin equipo</option>
                {catalog.teams.map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Visibilidad
              <select
                value={active.visibility}
                onChange={(e) =>
                  edit({
                    visibility: e.target.value as "public" | "internal",
                  })
                }
              >
                <option value="public">Agenda pública</option>
                <option value="internal">Solo agenda interna</option>
              </select>
            </label>
            {noteOpen ? (
              <label className="field">
                Nota privada
                <textarea
                  rows={4}
                  aria-label="Nota privada"
                  maxLength={12000}
                  autoFocus={noteFor === active.clientKey}
                  value={active.notes}
                  onChange={(e) => edit({ notes: e.target.value })}
                />
              </label>
            ) : (
              <button
                type="button"
                className="button button-outline add-note"
                onClick={() => setNoteFor(active.clientKey)}
              >
                + Nota privada
              </button>
            )}
            <label className="field">
              Indicación para en vivo
              <input
                maxLength={140}
                aria-describedby="live-note-help"
                placeholder="Ej.: entrar por el costado del escenario"
                value={active.liveNote}
                onChange={(e) => edit({ liveNote: e.target.value })}
              />
            </label>
            <p id="live-note-help" className="muted">
              La ven el vivo y quienes sirven. Hasta 140 caracteres.
            </p>
          </>
        )}
      </fieldset>
    </div>
  );
}
