"use client";
import { useRef } from "react";
import { SubmitButton } from "@/components/submit-button";
import { MAX_CHORDS, SONG_KEYS } from "@/lib/chords";
import { saveSongChords } from "@/app/(interno)/recursos/canciones-actions";
import { KeepForm } from "@/components/keep-form";
import { UnsavedFields } from "@/components/ui/unsaved-fields";

// Time the on-screen keyboard needs to finish opening before the layout is
// measured again (same as the lyrics form).
const KEYBOARD_MS = 300;

/**
 * 7.4 · El cifrado de una canción, una sola vez para todas las reuniones. El
 * tono que se elige acá es el del papel («cómo está escrito»); el de cada
 * reunión se elige en el repertorio. Sin cifrado todavía, el BPM se puede
 * guardar solo.
 */
export function SongChordsForm({
  songId,
  initial,
  initialKey,
  label,
  media,
  keep = {},
}: {
  songId: string;
  initial: string;
  initialKey: string | null;
  label: string;
  /** El BPM se guarda con el mismo botón. La base lo escribe junto con los
   *  enlaces, así que ellos viajan sin cambios. */
  media: { bpm: string; spotifyUrl: string; youtubeUrl: string };
  /** La búsqueda, los filtros y la página a los que vuelve la ficha. */
  keep?: Record<string, string>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <KeepForm formRef={formRef} action={saveSongChords} className="stack">
      <UnsavedFields description="Lo que escribiste se pierde si salís ahora." />
      <input type="hidden" name="songId" value={songId} />
      {Object.entries(keep).map(([k, v]) => (
        <input key={k} type="hidden" name={`keep_${k}`} value={v} />
      ))}
      <input type="hidden" name="id" value={songId} />
      <input type="hidden" name="bpmBefore" value={media.bpm} />
      <input type="hidden" name="spotifyUrl" value={media.spotifyUrl} />
      <input type="hidden" name="youtubeUrl" value={media.youtubeUrl} />
      <label className="field">
        BPM (opcional)
        <input
          type="number"
          inputMode="numeric"
          name="bpm"
          min={20}
          max={300}
          defaultValue={media.bpm}
        />
      </label>
      <label className="field">
        Cifrado
        <textarea
          name="chords"
          required={Boolean(initial)}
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
        <select
          name="key"
          required={Boolean(initial)}
          defaultValue={initialKey ?? ""}
        >
          <option value="" disabled={Boolean(initial)}>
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
        Acordes entre corchetes; cada parte empieza con # («# Coro»).
      </p>
      <SubmitButton variant="outline">{label}</SubmitButton>
    </KeepForm>
  );
}
