import { z } from "zod";

// Alabanza (S4) · «Carga en Música». La secuencia de la pantalla de carga —el
// equipo del día con su líder (opcional), las canciones en orden, las voces de
// cada canción y el resumen de salida— no decide nada por su cuenta: las reglas
// viven acá, sin base ni React, para poder probarlas.
//
// Lo que este archivo NO hace: no agrega permisos, no escribe letras ni cifrados
// y no manda nada a otra área. Lee lo que ya existe (el repertorio de Música y
// sus voces) y explica lo que falta.

/** De una a tres voces principales por canción (S3), el mismo tope de la base. */
export const MAX_LEAD_VOICES = 3;
/** Máximo de personas del equipo del día; la base topa en veinte. */
export const MAX_DAY_TEAM = 20;
/** Largo de la aclaración de salida; la base topa en 500. */
export const MAX_WORSHIP_NOTE = 500;

const worshipPerson = z.object({
  personId: z.uuid(),
  // El nombre llega solo a quien puede ver a la persona; si no, queda el id (S3).
  name: z.string().nullable().default(null),
});
const worshipTeamMember = worshipPerson.extend({
  leads: z.boolean().default(false),
});
export type WorshipPerson = z.infer<typeof worshipPerson>;
export type WorshipTeamMember = z.infer<typeof worshipTeamMember>;

const dayShape = z.object({
  /** Quien mira puede cargar (Responsable de Música, Colabora o Admin). */
  canWrite: z.boolean().default(false),
  team: z.array(worshipTeamMember).max(MAX_DAY_TEAM).default([]),
  /** Quiénes se pueden elegir: los integrantes del equipo de Música. */
  candidates: z.array(worshipPerson).default([]),
  note: z
    .string()
    .nullable()
    .optional()
    .transform((value) => (value ?? "").trim() || null),
});
/**
 * La lectura del equipo del día tal como la devuelve `public.get_worship_day`.
 * Una lectura que no llega deja la pantalla vacía y nunca la rompe: sin equipo
 * elegido la carga funciona igual (el paso es opcional).
 */
export const worshipDay = dayShape.catch({
  canWrite: false,
  team: [] as WorshipTeamMember[],
  candidates: [] as WorshipPerson[],
  note: null,
});
export type WorshipDay = z.infer<typeof worshipDay>;

export function parseWorshipDay(value: unknown): WorshipDay {
  return worshipDay.parse(value);
}

/** Qué quedó elegido: las personas en orden, quién lidera y si falta elegir. */
export function teamOfDay(day: WorshipDay) {
  const leader = day.team.find((member) => member.leads)?.personId ?? null;
  return {
    people: day.team.map((member) => member.personId),
    leader,
    pending: day.team.length === 0,
  };
}

type PostedTeam = {
  id: string;
  positions: { assignment: { personId: string; status: string } | null }[];
};
/**
 * «Equipo del día» proposed from the Música posts of the meeting (plan «bajar
 * toques», tanda 3): whoever has one, confirmed or not, except «No puedo». It is
 * only a proposal: nothing is written until «Guardar», and a saved team is never
 * replaced. `staffing` is null for whoever cannot read the posts.
 */
export function proposedDayTeam(
  day: WorshipDay,
  staffing: { teams: PostedTeam[] } | null,
  musicTeam: string | null,
): string[] {
  if (day.team.length) return [];
  const posts =
    staffing?.teams.find((team) => team.id === musicTeam)?.positions ?? [];
  const going = posts.flatMap(({ assignment }) =>
    assignment && assignment.status !== "unavailable"
      ? [assignment.personId]
      : [],
  );
  return [...new Set(going)]
    .filter((id) => day.candidates.some((person) => person.personId === id))
    .slice(0, MAX_DAY_TEAM);
}

/**
 * Las personas que la pantalla ofrece para anotar una voz: el equipo del día y,
 * si todavía no se eligió, los integrantes de Música. Nunca se pierde una voz ya
 * guardada aunque hoy no esté en la lista.
 */
export function voiceOptions(day: WorshipDay): WorshipPerson[] {
  return day.team.length ? day.team : day.candidates;
}

export function voiceChoices(
  day: WorshipDay,
  leads: { personId: string; name: string | null }[],
): WorshipPerson[] {
  const base = voiceOptions(day).map(({ personId, name }) => ({
    personId,
    name,
  }));
  for (const lead of leads)
    if (!base.some((person) => person.personId === lead.personId))
      base.push({ personId: lead.personId, name: lead.name });
  return base;
}

const leadVoices = z.array(
  z.object({
    songId: z.uuid(),
    leads: z
      .array(worshipPerson)
      .max(MAX_LEAD_VOICES, "Hasta tres voces por canción"),
  }),
);
/** Las voces guardadas, por canción (`public.get_song_lead_voices`). */
export function parseSongLeadVoices(
  value: unknown,
): Record<string, WorshipPerson[]> {
  const parsed = leadVoices.safeParse(value);
  if (!parsed.success) return {};
  return Object.fromEntries(
    parsed.data.map((row) => [row.songId, row.leads] as const),
  );
}

/** Suma una voz si hay lugar y no está repetida; la cuarta no entra. */
export function addVoice(voices: string[], personId: string): string[] {
  if (!personId || voices.includes(personId)) return voices;
  if (voices.length >= MAX_LEAD_VOICES) return voices;
  return [...voices, personId];
}

/**
 * «+ Otra voz»: opens one empty slot to pick a person in. Only one empty slot at a
 * time and never past the maximum; `addVoice` still rejects empty ids for
 * saved data.
 */
export function addVoiceSlot(slots: string[]): string[] {
  if (slots.length >= MAX_LEAD_VOICES || slots.includes("")) return slots;
  return [...slots, ""];
}

export function removeVoice(voices: string[], personId: string): string[] {
  return voices.filter((voice) => voice !== personId);
}

export function voicesFull(voices: unknown[]) {
  return voices.length >= MAX_LEAD_VOICES;
}

/** Una letra solo cuenta si tiene texto: los espacios no son una letra. */
export function hasLyrics(song: { lyrics?: string | null }) {
  return Boolean((song.lyrics ?? "").trim());
}

/**
 * Las canciones sin letra: la llamada de atención que queda siempre visible,
 * porque sin letra Multimedia no tiene qué proyectar (S4).
 */
export function missingLyrics<T extends { lyrics?: string | null }>(
  songs: T[],
): T[] {
  return songs.filter((song) => !hasLyrics(song));
}

export type LinkGap = {
  songId: string;
  title: string;
  /** Falta YouTube. */
  youtube: boolean;
  /** Falta Spotify. */
  spotify: boolean;
};
type SongWithLinks = {
  songId: string;
  title: string;
  youtubeUrl?: string | null;
  spotifyUrl?: string | null;
};
const has = (url: string | null | undefined) => Boolean((url ?? "").trim());

/**
 * Las canciones sin enlace para escucharlas: sin YouTube y sin Spotify. Tener
 * uno de los dos alcanza, y la lista es secundaria y opcional (S4): no bloquea
 * ni el cierre de la pantalla ni el «Compartir».
 */
export function missingLinks(songs: SongWithLinks[]): LinkGap[] {
  return songs
    .filter((song) => !has(song.youtubeUrl) && !has(song.spotifyUrl))
    .map((song) => ({
      songId: song.songId,
      title: song.title,
      youtube: true,
      spotify: true,
    }));
}

export function linkGapText(gap: LinkGap) {
  const missing = [gap.youtube && "YouTube", gap.spotify && "Spotify"].filter(
    Boolean,
  );
  return `Falta ${missing.join(" y ")}`;
}

/** El resumen de salida: dos listas y la aclaración escrita aparte. */
export function exitSummary(
  songs: (SongWithLinks & { lyrics?: string | null })[],
) {
  return { lyrics: missingLyrics(songs), links: missingLinks(songs) };
}

/**
 * El «Compartir» que ya existe (S5) depende del permiso y de que el vivo no haya
 * empezado. Nunca del resumen: la nota y los faltantes no bloquean nada.
 */
export function shareAvailable(view: { canShare: boolean; locked: boolean }) {
  return view.canShare && !view.locked;
}
