"use client";
import { useRef } from "react";
import { SubmitButton } from "@/components/submit-button";
import { MAX_LYRICS } from "@/lib/music/lyrics";
import { saveSongLyrics } from "@/app/(interno)/canciones/actions";
import { KeepForm } from "@/components/keep-form";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

// Time the on-screen keyboard needs to finish opening before the layout is
// measured again.
const KEYBOARD_MS = 300;

export function LyricsForm({
  songId,
  initial,
  label,
  keep = {},
  meetingId,
}: {
  songId: string;
  initial: string;
  label: string;
  /** The list context (search, filters, page) the ficha comes back to after saving. */
  keep?: Record<string, string>;
  /** The setlist it was opened from: saving goes back there. */
  meetingId?: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <KeepForm formRef={formRef} action={saveSongLyrics} className="stack">
      <UnsavedFields
        title="¿Salir sin guardar la letra?"
        description="Lo que escribiste se pierde si salís ahora."
        confirmLabel="Salir sin guardar"
      />
      <input type="hidden" name="songId" value={songId} />
      {meetingId && <input type="hidden" name="meetingId" value={meetingId} />}
      {Object.entries(keep).map(([k, v]) => (
        <input key={k} type="hidden" name={`keep_${k}`} value={v} />
      ))}
      <label className="field">
        Letra
        <textarea
          name="lyrics"
          required
          rows={6}
          maxLength={MAX_LYRICS}
          defaultValue={initial}
          placeholder="Pegá la letra acá…"
          // With the keyboard open the save button would stay under it.
          onFocus={() =>
            setTimeout(
              () =>
                formRef.current?.scrollIntoView({
                  block: "end",
                  behavior: "smooth",
                }),
              KEYBOARD_MS,
            )
          }
        />
      </label>
      <p className="muted">
        Una línea en blanco empieza una diapositiva nueva. Llega a todas las
        reuniones.
      </p>
      <SubmitButton>{label}</SubmitButton>
    </KeepForm>
  );
}
