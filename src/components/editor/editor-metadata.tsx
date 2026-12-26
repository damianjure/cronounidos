"use client";
import type { Dispatch, SetStateAction } from "react";
import {
  DEFAULT_TIMEZONE,
  type Catalog,
  type CatalogItem,
  type EditorSnapshot,
} from "@/lib/editor/model";

/** The meeting's title, date, time and classification, folded. */
export function EditorMetadata({
  snapshot,
  catalog,
  schedule,
  mobile,
  busy,
  setSnapshot,
}: {
  snapshot: EditorSnapshot;
  catalog: Catalog;
  schedule: string;
  mobile: boolean;
  busy: boolean;
  setSnapshot: Dispatch<SetStateAction<EditorSnapshot>>;
}) {
  const setMeta = (patch: Partial<EditorSnapshot["metadata"]>) =>
    setSnapshot((s) => ({ ...s, metadata: { ...s.metadata, ...patch } }));
  return (
    <details className="panel editor-metadata">
      <summary>
        {/* On phones the heading already says when it is. */}
        <strong>{mobile ? "Datos de la reunión" : schedule}</strong>
        <span className="muted">
          {mobile ? "Título, fecha, hora, tipo y serie" : "Clic para cambiar"}
        </span>
      </summary>
      <fieldset disabled={busy} className="field-grid">
        <label className="field">
          Título
          <input
            value={snapshot.metadata.title}
            maxLength={200}
            onChange={(e) => setMeta({ title: e.target.value })}
          />
        </label>
        <label className="field">
          Fecha
          <input
            type="date"
            value={snapshot.metadata.date}
            onChange={(e) => setMeta({ date: e.target.value })}
          />
        </label>
        <label className="field">
          Hora de inicio
          <input
            type="time"
            value={snapshot.metadata.startLocalTime}
            onChange={(e) => setMeta({ startLocalTime: e.target.value })}
          />
        </label>
        <label className="field">
          Zona horaria
          <select
            value={snapshot.metadata.timezone}
            onChange={(e) => setMeta({ timezone: e.target.value })}
          >
            <option value={DEFAULT_TIMEZONE}>Buenos Aires (Argentina)</option>
            {snapshot.metadata.timezone !== DEFAULT_TIMEZONE && (
              <option value={snapshot.metadata.timezone}>
                {snapshot.metadata.timezone}
              </option>
            )}
          </select>
        </label>
        {[
          ["meetingTypeId", "Tipo", catalog.meetingTypes],
          ["seriesId", "Serie", catalog.series],
        ].map(([key, label, items]) => (
          <label className="field" key={key as string}>
            {label as string}
            <select
              value={
                snapshot.metadata[key as "meetingTypeId" | "seriesId"] ?? ""
              }
              onChange={(e) =>
                setMeta({ [key as string]: e.target.value || null })
              }
            >
              <option value="">Sin seleccionar</option>
              {(items as CatalogItem[]).map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </fieldset>
    </details>
  );
}
