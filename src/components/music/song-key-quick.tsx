"use client";
import { saveSongKey } from "@/app/(interno)/repertorio/[id]/actions";
import { SongKeySelect } from "./song-key-select";

/**
 * Setlist, on the computer: the key of a song changed from its own row, without
 * opening the sheet. Choosing a key saves it (`saveSongKey`, the same action as always) and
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
      <SongKeySelect
        name="key"
        title={title}
        defaultValue={currentKey ?? ""}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
      />
    </form>
  );
}
