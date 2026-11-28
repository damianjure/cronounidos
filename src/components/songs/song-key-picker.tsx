import { SubmitButton } from "@/components/submit-button";
import { SONG_KEYS } from "@/lib/chords";
import { saveSongKey } from "@/app/(interno)/repertorio/[id]/actions";

/**
 * 7.4 · «Cada reunión elige solo el tono» (DECISIONS 25/11/2026): el cifrado de
 * la canción se guarda una vez y acá se elige el tono de esta reunión, con los
 * mismos tonos de siempre y la versión del repertorio que vio la pantalla.
 */
export function SongKeyPicker({
  songId,
  meetingId,
  version,
  current,
}: {
  songId: string;
  meetingId: string;
  version: number;
  current: string | null;
}) {
  return (
    <form action={saveSongKey} className="editor-toolbar">
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="expectedVersion" value={version} />
      <input type="hidden" name="songId" value={songId} />
      <label className="field">
        Tono de esta reunión
        <select name="key" defaultValue={current ?? ""}>
          <option value="">Sin tono</option>
          {SONG_KEYS.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </select>
      </label>
      <SubmitButton variant="outline">Guardar tono</SubmitButton>
    </form>
  );
}
