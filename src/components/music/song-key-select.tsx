"use client";
import type { ChangeEvent } from "react";
import { SONG_KEYS } from "@/lib/chords";

/**
 * The key picker of a song row: «Sin tono» and the keys the Setlist offers. A
 * key saved before the list existed (free text) stays selectable instead of
 * silently turning into «Sin tono».
 */
export function SongKeySelect({
  title,
  defaultValue,
  name,
  onChange,
}: {
  title: string;
  defaultValue?: string;
  name?: string;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}) {
  const current = defaultValue ?? "";
  const known = !current || SONG_KEYS.includes(current);
  return (
    <select
      name={name}
      aria-label={`Tono de ${title}`}
      defaultValue={defaultValue}
      onChange={onChange}
    >
      <option value="">Sin tono</option>
      {!known && <option value={current}>Tono {current}</option>}
      {SONG_KEYS.map((key) => (
        <option key={key} value={key}>
          Tono {key}
        </option>
      ))}
    </select>
  );
}
