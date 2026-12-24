"use client";
import { useActionState } from "react";
import { saveSongMedia } from "@/app/(interno)/cronograma/contenidos/actions";
import { useFormFeedback } from "@/components/form-feedback";
import { Button } from "@/components/ui/button";
import type { FormResult } from "@/lib/ux-forms";

/**
 * El BPM se edita con los acordes (14/12/2026). La base guarda BPM y enlaces
 * juntos, así que los enlaces viajan sin cambios.
 */
export function SongBpmForm({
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
    <form
      ref={ref}
      action={action}
      className="editor-fields"
      // React resets a form after its action: a refused save lost the text.
      onReset={(event) => event.preventDefault()}
    >
      <input type="hidden" name="id" value={songId} />
      <input type="hidden" name="spotifyUrl" value={spotifyUrl} />
      <input type="hidden" name="youtubeUrl" value={youtubeUrl} />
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
        {pending ? "Guardando…" : "Guardar BPM"}
      </Button>
    </form>
  );
}
