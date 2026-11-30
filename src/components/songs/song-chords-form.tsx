"use client";
import { useRef } from "react";
import { SubmitButton } from "@/components/submit-button";
import { MAX_CHORDS, SONG_KEYS } from "@/lib/chords";
import { saveSongChords } from "@/app/(interno)/recursos/canciones-actions";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

// Time the on-screen keyboard needs to finish opening before the layout is
// measured again (same as the lyrics form).
const KEYBOARD_MS = 300;

/**
 * 7.4 · El cifrado de una canción, una sola vez para todas las reuniones. El
 * tono que se elige acá es el del papel («cómo está escrito»); el de cada
 * reunión se elige en el repertorio.
 */
export function SongChordsForm({
  songId,
  initial,
  initialKey,
  label,
}: {
  songId: string;
  initial: string;
  initialKey: string | null;
  label: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={saveSongChords} className="stack">
      <UnsavedFields
        title="¿Salir sin guardar los acordes?"
        description="Lo que escribiste se pierde si salís ahora."
        confirmLabel="Salir sin guardar"
      />
      <input type="hidden" name="songId" value={songId} />
      <label className="field">
        Cifrado
        <textarea
          name="chords"
          required
          rows={8}
          maxLength={MAX_CHORDS}
          defaultValue={initial}
          placeholder={
            "# Intro\n[C] [G] [Am] [F]\n# Verso 1\n[C]Cuán grande es [G]Él"
          }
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
      <label className="field">
        Tono en que está escrito
        <select name="key" required defaultValue={initialKey ?? ""}>
          <option value="" disabled>
            Elegí el tono
          </option>
          {SONG_KEYS.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </select>
      </label>
      <p className="muted">
        Poné cada acorde entre corchetes en la línea de la letra y separá las
        partes con una línea que empiece con # («# Intro», «# Verso», «# Coro»).
        Se guarda una sola vez para todas las reuniones: cada reunión elige su
        tono. Máximo {MAX_CHORDS} caracteres.
      </p>
      <SubmitButton>{label}</SubmitButton>
    </form>
  );
}
