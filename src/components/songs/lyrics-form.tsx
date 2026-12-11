"use client";
import { useRef } from "react";
import { SubmitButton } from "@/components/submit-button";
import { MAX_LYRICS } from "@/lib/music/lyrics";
import { saveSongLyrics } from "@/app/(interno)/canciones/actions";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

// Time the on-screen keyboard needs to finish opening before the layout is
// measured again.
const KEYBOARD_MS = 300;

export function LyricsForm({
  songId,
  initial,
  label,
}: {
  songId: string;
  initial: string;
  label: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={saveSongLyrics} className="stack">
      <UnsavedFields
        title="¿Salir sin guardar la letra?"
        description="Lo que escribiste se pierde si salís ahora."
        confirmLabel="Salir sin guardar"
      />
      <input type="hidden" name="songId" value={songId} />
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
        Una línea en blanco empieza una diapositiva nueva. Máximo {MAX_LYRICS}{" "}
        caracteres. Se corrige una vez y llega a todas las reuniones. Si falta,
        Multimedia no podrá proyectarla.
      </p>
      <SubmitButton>{label}</SubmitButton>
    </form>
  );
}
