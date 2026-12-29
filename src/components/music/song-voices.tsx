"use client";
import { useState } from "react";
import { SideForm } from "@/components/side-form";
import { SubmitButton } from "@/components/submit-button";
import { saveSongToneVoices } from "@/app/(interno)/repertorio/[id]/actions";
import { SONG_KEYS } from "@/lib/chords";
import {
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
  leads,
  options,
  editable,
  version,
  currentKey,
  parts = [],
  currentPart = null,
}: {
  meetingId: string;
  songId: string;
  leads: WorshipPerson[];
  options: WorshipPerson[];
  editable: boolean;
  /** Versión del repertorio que vio la pantalla (para el tono). */
  version: number;
  currentKey: string | null;
  /** Las partes de su actividad: con alguna se elige «En qué parte se toca». */
  parts?: { key: string; title: string }[];
  currentPart?: string | null;
}) {
  const [voices, setVoices] = useState<string[]>(
    // The first voice is already there to choose; empty, it is not saved.
    leads.length ? leads.map((lead) => lead.personId) : [""],
  );
  const full = voicesFull(voices);
  const waiting = voices.includes("");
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
          {/* A key saved as free text stays: saving the voices must not erase it. */}
          {currentKey && !SONG_KEYS.includes(currentKey) && (
            <option value={currentKey}>{currentKey}</option>
          )}
          {SONG_KEYS.map((key) => (
            <option key={key} value={key}>
              {key}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
  const partGroup = parts.length > 0 && (
    <div className="song-group">
      <label className="song-group-label">
        <span className="song-label">En qué parte se toca</span>
        <select name="part" defaultValue={currentPart ?? ""}>
          <option value="">Toda la actividad</option>
          {parts.map((part) => (
            <option key={part.key} value={part.key}>
              {part.title}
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
      <SideForm
        action={saveSongToneVoices}
        savedText="Canción guardada."
        className="song-setup"
        data-song-voices="true"
      >
        {hidden}
        {keyGroup}
        {partGroup}
        <p className="muted">
          Todavía no hay personas en Música. Las carga Admin.
        </p>
        <SubmitButton variant="outline">Guardar</SubmitButton>
      </SideForm>
    );

  return (
    <SideForm
      action={saveSongToneVoices}
      savedText="Canción guardada."
      className="song-setup"
      data-song-voices="true"
    >
      {hidden}
      {keyGroup}
      {partGroup}
      <fieldset className="song-group">
        <legend className="song-label">
          Voces <span className="song-helper">hasta tres, opcional</span>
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
            {(voice || voices.length > 1) && (
              <button
                className="button button-outline"
                type="button"
                aria-label={`Quitar voz ${index + 1}`}
                onClick={() =>
                  setVoices((before) =>
                    before.length > 1
                      ? before.filter((_, at) => at !== index)
                      : [""],
                  )
                }
              >
                Quitar voz
              </button>
            )}
          </div>
        ))}
        {!full && (
          <div className="song-voice-row song-voice-add">
            <button
              className="button button-outline"
              type="button"
              disabled={waiting}
              onClick={() => setVoices((before) => addVoiceSlot(before))}
            >
              + Otra voz
            </button>
          </div>
        )}
      </fieldset>
      <SubmitButton variant="outline" disabled={waiting && voices.length > 1}>
        Guardar
      </SubmitButton>
    </SideForm>
  );
}
