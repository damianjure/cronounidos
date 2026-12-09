"use client";
import { useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { saveSongToneVoices } from "@/app/(interno)/repertorio/[id]/actions";
import { SONG_KEYS } from "@/lib/chords";
import {
  MAX_LEAD_VOICES,
  addVoiceSlot,
  voicesFull,
  type WorshipPerson,
} from "@/lib/music/worship";

/**
 * Alabanza (S4, S3) · tercer paso de la carga: el tono de la reunión y las voces
 * principales de cada canción (de una a tres), con un solo «Guardar»
 * (`saveSongToneVoices`, que usa los pasos de siempre). Las voces se guardan
 * con `save_song_lead_voices` (solo Música) y
 * el nombre se ve con los permisos de siempre: quien no puede ver a la persona
 * ve el id sin error. No se toca la voz única de las reuniones viejas.
 */
export function SongVoices({
  meetingId,
  songId,
  title,
  leads,
  options,
  editable,
  version,
  currentKey,
}: {
  meetingId: string;
  songId: string;
  title: string;
  leads: WorshipPerson[];
  options: WorshipPerson[];
  editable: boolean;
  /** Versión del repertorio que vio la pantalla (para el tono). */
  version: number;
  currentKey: string | null;
}) {
  const [voices, setVoices] = useState<string[]>(
    leads.map((lead) => lead.personId),
  );
  const full = voicesFull(voices);
  const nameOf = (id: string) =>
    options.find((person) => person.personId === id)?.name ??
    leads.find((lead) => lead.personId === id)?.name ??
    "Voz asignada";
  const set = (index: number, id: string) =>
    setVoices((before) =>
      before.map((voice, at) => (at === index ? id : voice)),
    );

  if (!editable)
    return (
      <p className="muted">
        {leads.length
          ? `Voces: ${leads.map((lead) => nameOf(lead.personId)).join(" · ")}`
          : "Voces: sin asignar."}
      </p>
    );
  const keyGroup = (
    <div className="song-group">
      <label className="song-group-label">
        <span className="song-label">Tono</span>
        <select name="key" defaultValue={currentKey ?? ""}>
          <option value="">Sin tono</option>
          {SONG_KEYS.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
  const hidden = (
    <>
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="expectedVersion" value={version} />
      <input type="hidden" name="songId" value={songId} />
    </>
  );

  if (options.length === 0)
    return (
      <form
        action={saveSongToneVoices}
        className="song-setup"
        data-song-voices="true"
      >
        {hidden}
        {keyGroup}
        <p className="muted">
          Todavía no hay personas para elegir: el equipo de Música se carga
          desde Admin. La canción «{title}» queda igual.
        </p>
        <SubmitButton variant="outline">Guardar</SubmitButton>
      </form>
    );

  return (
    <form
      action={saveSongToneVoices}
      className="song-setup"
      data-song-voices="true"
    >
      {hidden}
      {keyGroup}
      <fieldset className="song-group">
        <legend className="song-label">
          Voces <span className="song-helper">de una a tres, opcional</span>
        </legend>
        {voices.map((voice, index) => (
          <div className="song-voice-row" key={index}>
            <label className="song-group-label">
              <span className="song-label">Voz {index + 1}</span>
              <select
                name="voice"
                value={voice}
                onChange={(event) => set(index, event.target.value)}
              >
                <option value="">Elegí una persona</option>
                {options
                  .filter(
                    (person) =>
                      person.personId === voice ||
                      !voices.includes(person.personId),
                  )
                  .map((person) => (
                    <option key={person.personId} value={person.personId}>
                      {person.name ?? "Integrante de Música"}
                    </option>
                  ))}
              </select>
            </label>
            <button
              className="button button-outline"
              type="button"
              aria-label={`Quitar voz ${index + 1}`}
              onClick={() =>
                setVoices((before) => before.filter((_, at) => at !== index))
              }
            >
              Quitar voz
            </button>
          </div>
        ))}
        <div className="song-voice-row song-voice-add">
          <button
            className="button button-outline"
            type="button"
            disabled={full}
            onClick={() => setVoices((before) => addVoiceSlot(before))}
          >
            + voz
          </button>
          <span className="muted">
            {full
              ? "Hasta tres voces por canción."
              : `Podés sumar ${MAX_LEAD_VOICES - voices.length} más.`}
          </span>
        </div>
      </fieldset>
      <SubmitButton variant="outline" disabled={voices.some((v) => !v)}>
        Guardar
      </SubmitButton>
    </form>
  );
}
