"use client";
import { useActionState } from "react";
import { saveSongMedia } from "@/app/(interno)/cronograma/contenidos/actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/ux-forms";

/**
 * BPM and Spotify/YouTube links of a song, for Música (DECISIONS «Precisión
 * posterior para Música»). Title, lyrics and removal stay with who edits the
 * library; this form never sends them.
 */
export function SongMediaForm({
  songId,
  bpm,
  spotifyUrl,
  youtubeUrl,
}: {
  songId: string;
  bpm: string;
  spotifyUrl: string;
  youtubeUrl: string;
}) {
  const [state, action, pending] = useActionState(
    (previous: FormResult, form: FormData) => saveSongMedia(previous, form),
    { message: "" } as FormResult,
  );
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <form ref={ref} action={action} className="editor-fields">
      <input type="hidden" name="id" value={songId} />
      <div className="field-grid">
        <label className="field">
          Spotify (opcional)
          <input
            aria-label="Spotify (opcional)"
            type="url"
            name="spotifyUrl"
            maxLength={2048}
            defaultValue={spotifyUrl}
            placeholder="https://open.spotify.com/track/…"
            {...attrs("spotifyUrl")}
          />
          {error("spotifyUrl")}
          <small>Enlace a una canción, no a una playlist.</small>
        </label>
        <label className="field">
          YouTube (opcional)
          <input
            aria-label="YouTube (opcional)"
            type="url"
            name="youtubeUrl"
            maxLength={2048}
            defaultValue={youtubeUrl}
            placeholder="https://www.youtube.com/watch?v=…"
            {...attrs("youtubeUrl")}
          />
          {error("youtubeUrl")}
        </label>
      </div>
      <label className="field">
        BPM (opcional)
        <input
          aria-label="BPM (opcional)"
          type="number"
          inputMode="numeric"
          name="bpm"
          min={20}
          max={300}
          defaultValue={bpm}
          {...attrs("bpm")}
        />
        {error("bpm")}
      </label>
      {state.message && (
        <p
          className={`form-message ${state.ok ? "" : "error"}`}
          role={state.ok ? "status" : "alert"}
          tabIndex={-1}
        >
          {state.message}
        </p>
      )}
      <Button type="submit" variant="outline" disabled={pending}>
        {pending ? "Guardando…" : "Guardar cambios"}
      </Button>
    </form>
  );
}
