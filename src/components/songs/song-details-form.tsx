"use client";
import { keepOnFailure } from "@/lib/keep-on-failure";
import { useActionState } from "react";
import { saveSongDetails } from "@/app/(interno)/cronograma/contenidos/actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/ux-forms";

/**
 * Title, artist and tag of a song, for whoever loads songs (DECISIONS 10/12/2026).
 * Lyrics, BPM, links and removal keep their own owners; this form sends none
 * of them.
 */
export function SongDetailsForm({
  songId,
  title,
  artist,
  tag,
}: {
  songId: string;
  title: string;
  artist: string;
  tag: string;
}) {
  const [state, action, pending] = useActionState(
    keepOnFailure((previous: FormResult, form: FormData) =>
      saveSongDetails(previous, form),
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
      <label className="field">
        Título
        <input
          aria-label="Título"
          name="title"
          required
          maxLength={200}
          defaultValue={title}
          {...attrs("title")}
        />
        {error("title")}
      </label>
      <label className="field">
        Artista (opcional)
        <input
          aria-label="Artista (opcional)"
          name="artist"
          maxLength={200}
          defaultValue={artist}
          {...attrs("artist")}
        />
        {error("artist")}
      </label>
      <label className="field">
        Etiqueta
        <select name="tag" defaultValue={tag}>
          <option value="music">Música</option>
          <option value="choir">Coro</option>
          <option value="both">Coro y Música</option>
        </select>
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
        {pending ? "Guardando…" : "Guardar"}
      </Button>
    </form>
  );
}
