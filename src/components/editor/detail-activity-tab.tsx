"use client";
import {
  FREE_TIME_NAME,
  HEADER_NAME,
  type Catalog,
  type EditorBlock,
} from "@/lib/editor/model";
import { teamNoteLabel, teamNoteReaders } from "@/lib/editor/team-note";
import { MinutesStepper } from "./minutes-stepper";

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
  /** The activity whose «+ Nota para el equipo» was opened. */
  noteFor: string | null;
  setNoteFor: (key: string) => void;
}) {
  const noteOpen = !!active.notes || noteFor === active.clientKey;
  const noteLabel = teamNoteLabel(!!active.teamId);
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
              <MinutesStepper
                id={minutesId}
                label="Duración (minutos)"
                seconds={active.durationSeconds}
                onSeconds={(durationSeconds) => edit({ durationSeconds })}
              />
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
            Mostrar en el enlace público como «Libre»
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
                <option value="public">Enlace público</option>
                <option value="internal">Solo programa interno</option>
              </select>
            </label>
            {noteOpen ? (
              <>
                <label className="field">
                  {noteLabel}
                  <textarea
                    rows={4}
                    aria-label={noteLabel}
                    aria-describedby="team-note-help"
                    maxLength={12000}
                    autoFocus={noteFor === active.clientKey}
                    value={active.notes}
                    onChange={(e) => edit({ notes: e.target.value })}
                  />
                </label>
                <p id="team-note-help" className="muted">
                  {teamNoteReaders(
                    !!active.teamId,
                    catalog.teams.find((t) => t.id === active.teamId)?.name,
                  )}
                </p>
              </>
            ) : (
              <button
                type="button"
                className="button button-outline add-note"
                onClick={() => setNoteFor(active.clientKey)}
              >
                + {noteLabel}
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
