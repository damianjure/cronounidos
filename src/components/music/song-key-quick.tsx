"use client";
import { saveSongKey } from "@/app/(interno)/repertorio/[id]/actions";
import { SONG_KEYS } from "@/lib/chords";

/**
 * Setlist: the key of a song changed from its own row, without opening the
 * sheet. Choosing a key saves it (`saveSongKey`, the same action as always) and
 * the page comes back with «Tono guardado.». The sheet keeps the voices and
 * the note.
 */
export function SongKeyQuick({
  meetingId,
  songId,
  title,
  version,
  currentKey,
}: {
  meetingId: string;
  songId: string;
  title: string;
  /** Versión del repertorio que vio la pantalla. */
  version: number;
  currentKey: string | null;
}) {
  return (
    <form action={saveSongKey} className="song-key-quick">
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="expectedVersion" value={version} />
      <input type="hidden" name="songId" value={songId} />
      <select
        name="key"
        aria-label={`Tono de ${title}`}
        defaultValue={currentKey ?? ""}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      >
        <option value="">Sin tono</option>
        {SONG_KEYS.map((key) => (
          <option key={key} value={key}>
            Tono {key}
          </option>
        ))}
      </select>
    </form>
  );
}
