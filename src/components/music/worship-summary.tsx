import type { ReactNode } from "react";
import { LyricsForm } from "@/components/songs/lyrics-form";
import { SubmitButton } from "@/components/submit-button";
import { saveWorshipNote } from "@/app/(interno)/repertorio/[id]/actions";
import { appPath } from "@/lib/app-path";
import {
  MAX_WORSHIP_NOTE,
  exitSummary,
  linkGapText,
} from "@/lib/music/worship";

type SummarySong = {
  songId: string;
  title: string;
  lyrics?: string | null;
  youtubeUrl?: string | null;
  spotifyUrl?: string | null;
};

/**
 * Alabanza (S4) · el resumen de salida de la carga en Música. Se ve en la misma
 * pantalla del repertorio, siempre, no solo al cerrar: la falta de letra queda
 * como llamada de atención permanente y se carga ahí mismo con el editor de
 * letras de siempre (una sola corrección llega a todas las reuniones). Los
 * enlaces son secundarios y opcionales, y la aclaración es libre.
 *
 * Nada de esto bloquea: la pantalla se cierra cuando quieras y el «Compartir»
 * que ya existe no depende de estas listas (S5).
 */
export function WorshipSummary({
  meetingId,
  songs,
  note,
  editable,
  linkData,
  children,
}: {
  meetingId: string;
  songs: SummarySong[];
  note: string | null;
  /** Quien mira puede cargar letras y aclaraciones (Música). */
  editable: boolean;
  /** Se pudieron leer los enlaces de la biblioteca (solo Música los ve). */
  linkData: boolean;
  /** Lo que cierra la carga: playlist y «Compartir» (los pone la pantalla). */
  children?: ReactNode;
}) {
  const summary = exitSummary(songs);
  const links = linkData ? summary.links : [];
  return (
    <section
      className="panel"
      id="resumen-alabanza"
      aria-labelledby="resumen-alabanza-title"
      data-worship-summary="true"
    >
      <h2 id="resumen-alabanza-title">Revisar y compartir</h2>
      {summary.lyrics.length ? (
        <>
          <p
            className="notice"
            data-worship-missing-lyrics="true"
            role="status"
          >
            {summary.lyrics.length === 1
              ? "Una canción no tiene letra."
              : `${summary.lyrics.length} canciones no tienen letra.`}{" "}
            Multimedia no va a tener qué proyectar: cargala acá mismo.
          </p>
          <ul className="stack">
            {summary.lyrics.map((song) => (
              <li key={song.songId}>
                <strong>{song.title}</strong>{" "}
                <span className="pill" data-tone="pending">
                  Sin letra
                </span>
                {editable ? (
                  <details>
                    <summary>Cargar la letra de {song.title}</summary>
                    <LyricsForm
                      songId={song.songId}
                      initial={song.lyrics ?? ""}
                      label="Guardar letra"
                    />
                  </details>
                ) : null}
              </li>
            ))}
          </ul>
        </>
      ) : songs.length ? (
        <p className="muted" data-worship-missing-lyrics="false">
          Todas las canciones tienen letra.
        </p>
      ) : null}
      {links.length ? (
        <p className="muted" data-worship-missing-links="true">
          Sin enlace de YouTube ni de Spotify (secundario, opcional):{" "}
          {links
            .map((gap) => `${gap.title} (${linkGapText(gap).toLowerCase()})`)
            .join(" · ")}
          . No hace falta para seguir: la lista queda como recordatorio.
        </p>
      ) : null}
      {editable ? (
        <form action={saveWorshipNote} className="stack">
          <input type="hidden" name="meetingId" value={meetingId} />
          <label className="field">
            Una aclaración (opcional)
            <textarea
              name="note"
              rows={3}
              maxLength={MAX_WORSHIP_NOTE}
              defaultValue={note ?? ""}
              placeholder="Por ejemplo: la letra de la tercera la paso el sábado."
            />
          </label>
          <p className="muted">
            Es para Música: no bloquea el cierre de la pantalla ni el
            «Compartir». Compartir no depende de esto.
          </p>
          <SubmitButton variant="outline">Guardar la aclaración</SubmitButton>
        </form>
      ) : note ? (
        <p className="muted">Aclaración de Música: {note}</p>
      ) : null}
      {children}
      <p className="worship-exit">
        <a className="button button-outline" href={appPath("/repertorio")}>
          Salir del setlist
        </a>
      </p>
    </section>
  );
}
