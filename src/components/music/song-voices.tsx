"use client";
import { useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { saveSongVoices } from "@/app/(interno)/repertorio/[id]/actions";
import {
  MAX_LEAD_VOICES,
  addVoiceSlot,
  voicesFull,
  type WorshipPerson,
} from "@/lib/music/worship";

/**
 * Alabanza (S4, S3) · tercer paso de la carga: las voces principales de cada
 * canción, de una a tres. Se guardan con `save_song_lead_voices` (solo Música) y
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
}: {
  meetingId: string;
  songId: string;
  title: string;
  leads: WorshipPerson[];
  options: WorshipPerson[];
  editable: boolean;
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
  if (options.length === 0)
    return (
      <p className="muted">
        Todavía no hay personas para elegir: el equipo de Música se carga desde
        Admin. La canción «{title}» queda igual.
      </p>
    );

  return (
    <form action={saveSongVoices} className="stack" data-song-voices="true">
      <input type="hidden" name="meetingId" value={meetingId} />
      <input type="hidden" name="songId" value={songId} />
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="muted">
          Voces de «{title}» (de una a tres, opcional)
        </legend>
        {voices.map((voice, index) => (
          <div className="editor-toolbar" key={index}>
            <label className="field">
              Voz {index + 1}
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
              onClick={() =>
                setVoices((before) => before.filter((_, at) => at !== index))
              }
            >
              Quitar
            </button>
          </div>
        ))}
        <div className="editor-toolbar">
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
        Guardar voces
      </SubmitButton>
    </form>
  );
}
