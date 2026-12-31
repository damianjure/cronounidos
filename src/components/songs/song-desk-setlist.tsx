"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { StripBlocks, useWide } from "@/components/meeting/meeting-desk";
import { appPath } from "@/lib/app-path";
import type { StripBlock } from "@/lib/meeting-desk";

/**
 * The Setlist of the next meeting beside the library, only on a computer
 * (owner, 30/12/2026): «＋» in the list adds here. Changing the order or the
 * key stays in the Setlist itself.
 */
export function SongDeskSetlist({
  id,
  title,
  day,
  songs,
  open,
  other,
}: {
  id: string;
  title: string;
  day: string;
  songs: { id: string; title: string; key: string | null }[];
  open: string | null;
  other: string;
}) {
  const wide = useWide();
  const [strip, setStrip] = useState<StripBlock[]>();
  useEffect(() => {
    if (!wide) return;
    const stop = new AbortController();
    fetch(appPath(`/api/reuniones/tiras?ids=${id}`), { signal: stop.signal })
      .then((response) => (response.ok ? response.json() : {}))
      .then((strips: Record<string, StripBlock[]>) => setStrip(strips[id]))
      // Decoration: the panel says everything without it.
      .catch(() => {});
    return () => stop.abort();
  }, [wide, id]);
  if (!wide) return null;
  return (
    <section className="desk-ink song-desk-setlist" aria-label="Setlist">
      <h2>Setlist</h2>
      <p>
        {title} · {day}
      </p>
      <StripBlocks blocks={strip} />
      {songs.length === 0 ? (
        <p>Todavía no tiene canciones. Tocá «＋» en la lista.</p>
      ) : (
        <ol>
          {songs.map((song, index) => (
            <li key={song.id} data-open={song.id === open ? "" : undefined}>
              <span aria-hidden="true">{index + 1}</span>
              <span>
                <strong>{song.title}</strong>
                <small>{song.key ? `Tono ${song.key}` : "Sin tono"}</small>
              </span>
            </li>
          ))}
        </ol>
      )}
      <div className="song-desk-setlist-actions">
        <Link className="button button-outline" href={other}>
          Agregar a otra reunión
        </Link>
        <Link className="button button-primary" href={`/repertorio/${id}`}>
          Abrir Setlist
        </Link>
      </div>
    </section>
  );
}
