"use client";
import { SongKeySelect } from "@/components/music/song-key-select";
import type { Catalog, EditorBlock } from "@/lib/editor/model";
import { CatalogChoices as Choices } from "./catalog-choices";

/** «Canciones»: which ones, in order, their key and the part they belong to. */
export function DetailSongsTab({
  active,
  busy,
  catalog,
  edit,
  hidden,
}: {
  active: EditorBlock;
  busy: boolean;
  catalog: Catalog;
  edit: (patch: Partial<EditorBlock>) => void;
  hidden: boolean;
}) {
  return (
    <div data-detail-tab="canciones" hidden={hidden}>
      <Choices
        key={`${active.clientKey}-songs`}
        label="Canciones en orden"
        summary={`En orden · ${active.songIds.length}`}
        section="songs"
        suggested
        items={catalog.songs}
        value={active.songIds}
        disabled={busy}
        onChange={(songIds) => edit({ songIds })}
        addLabel="+ Agregar canciones"
        rowExtra={(songId) => (
          <span className="song-key-quick">
            <SongKeySelect
              title={
                catalog.songs.find((s) => s.id === songId)?.name ?? "la canción"
              }
              value={active.songKeys?.[songId] ?? ""}
              disabled={busy}
              onChange={(e) =>
                edit({
                  songKeys: {
                    ...active.songKeys,
                    [songId]: e.target.value,
                  },
                })
              }
            />
          </span>
        )}
      />
      {active.songIds.length > 0 && active.parts.length > 0 && (
        <fieldset className="editor-fields song-parts" disabled={busy}>
          <legend>¿En qué parte se toca cada canción? (opcional)</legend>
          {active.songIds.map((songId) => {
            const song = catalog.songs.find((s) => s.id === songId);
            const assigned = active.songParts?.[songId];
            const value = active.parts.some((p) => p.clientKey === assigned)
              ? assigned
              : "";
            return (
              <label className="field" key={songId}>
                {`Parte de ${song?.name ?? "la canción"}`}
                <select
                  value={value}
                  onChange={(e) => {
                    const next = { ...active.songParts };
                    if (e.target.value) next[songId] = e.target.value;
                    else delete next[songId];
                    edit({ songParts: next });
                  }}
                >
                  <option value="">Toda la actividad</option>
                  {active.parts.map((part) => (
                    <option key={part.clientKey} value={part.clientKey}>
                      {part.title}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </fieldset>
      )}
    </div>
  );
}
