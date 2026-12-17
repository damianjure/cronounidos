"use client";
import type { ChangeEvent } from "react";
import { SONG_KEYS } from "@/lib/chords";

/**
 * The key picker of a song row: «Sin tono» and the keys the Setlist offers. The
 * Setlist (`SongKeyQuick`) and the activity editor share it, so both rows look
 * and read the same. A key saved before the list existed (free text) stays
 * selectable instead of silently turning into «Sin tono».
 */
export function SongKeySelect({
  title,
  value,
  defaultValue,
  name,
  disabled,
  onChange,
}: {
  title: string;
  /** Controlled use (the editor's draft). */
  value?: string;
  /** Uncontrolled use (a form that submits). */
  defaultValue?: string;
  name?: string;
  disabled?: boolean;
  onChange: (event: ChangeEvent<HTMLSelectElement>) => void;
}) {
  const current = value ?? defaultValue ?? "";
  const known = !current || SONG_KEYS.includes(current);
  return (
    <select
      name={name}
      aria-label={`Tono de ${title}`}
      value={value}
      defaultValue={value === undefined ? defaultValue : undefined}
      disabled={disabled}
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
