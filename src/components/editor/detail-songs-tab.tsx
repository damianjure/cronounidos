"use client";
import Link from "next/link";
import type { Catalog, EditorBlock } from "@/lib/editor/model";
import { blockSetlist } from "@/lib/music/editor-setlist";
import { useSetlist } from "./setlist-context";

/**
 * «Canciones»: the ones of the Setlist in this activity, to read. They are
 * loaded in the Setlist, the only list of the meeting (owner, 29/12/2026).
 */
export function DetailSongsTab({
  active,
  catalog,
  hidden,
}: {
  active: EditorBlock;
  catalog: Catalog;
  hidden: boolean;
}) {
  const setlist = useSetlist();
  const { songs, note } = blockSetlist(setlist, active, catalog.songs);
  const partName = (key: string | null) =>
    active.parts.find((part) => part.clientKey === key)?.title;
  const groups =
    setlist?.groups.find((b) => b.blockKey === active.clientKey)?.songs ?? [];
  return (
    <div data-detail-tab="canciones" hidden={hidden}>
      <div className="stack-compact">
        {songs.length > 0 && (
          <ol className="live-songs" aria-label="Canciones en orden">
            {songs.map((song) => (
              <li key={song.id}>
                <span className="live-song-title">{song.title}</span>
                <small className="muted">
                  {[song.key && `Tono ${song.key}`, partName(song.partKey)]
                    .filter(Boolean)
                    .join(" · ")}
                </small>
              </li>
            ))}
          </ol>
        )}
        {groups.length > 0 && (
          <ul className="list-clean" aria-label="Grupos y especiales">
            {groups.map((song) => (
              <li key={song.id}>
                {song.title}{" "}
                {!song.lyrics && (
                  <span className="st" data-tone="warn">
                    Falta la letra
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        {!songs.length && !groups.length && (
          <p className="muted">
            {note ?? "Esta actividad no tiene canciones."}
          </p>
        )}
        {setlist && (
          <p>
            <Link
              className="button button-outline"
              href={`/repertorio/${setlist.meetingId}`}
            >
              {setlist.canLoad ? "Cargar en el Setlist" : "Ver el Setlist"}
            </Link>
          </p>
        )}
      </div>
    </div>
  );
}
