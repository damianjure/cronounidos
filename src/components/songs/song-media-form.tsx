"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState } from "react";
import { saveSongMedia } from "@/app/(interno)/cronograma/contenidos/actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/ux-forms";

/**
 * Spotify/YouTube links of a song, for Música (DECISIONS «Precisión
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
    keepOnFailure((previous: FormResult, form: FormData) =>
      saveSongMedia(previous, form),
    ),
    { message: "" } as FormResult,
  );
  const { ref, attrs, error } = useFormFeedback(state);
  return (
    <form
      ref={ref}
      action={action}
      className="editor-fields"
      // React resets a form after its action: a refused save lost the text.
      onReset={(event) => event.preventDefault()}
    >
      <input type="hidden" name="id" value={songId} />
      {/* El BPM se edita en «Acordes»; acá viaja sin cambios. */}
      <input type="hidden" name="bpm" value={bpm} />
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
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
