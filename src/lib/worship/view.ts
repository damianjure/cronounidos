import { z } from "zod";

// Alabanza (S9, S10) · la lectura acotada del día: `public.get_worship_view`.
// Es la única lectura de las canciones que usan la tarjeta cerrada del programa
// y «Sigue» en En vivo. No trae letra, artista ni acordes —tampoco acá se piden—
// y las voces viajan como ids de persona: el nombre se resuelve con los permisos
// de siempre. El único nombre resuelto es el responsable del día (fue pedido).
export const worshipSong = z.object({
  position: z.number().int().nonnegative(),
  title: z.string(),
  hasLyrics: z.boolean(),
  // Los enlaces van solo cuando existen: la clave falta si no hay.
  youtubeUrl: z.string().optional(),
  spotifyUrl: z.string().optional(),
  // Hasta tres voces principales, como ids y en orden (S3).
  leadIds: z.array(z.uuid()).max(3).default([]),
});
export const worshipView = z.object({
  date: z.string(),
  hasBlock: z.boolean(),
  blockId: z.uuid().nullable().default(null),
  blockTypeId: z.uuid().nullable().default(null),
  blockTitle: z.string().nullable().default(null),
  shared: z.object({
    shared: z.boolean(),
    version: z.number().int().nullable().default(null),
    sharedAt: z.string().nullable().default(null),
  }),
  // De dónde salieron las canciones; las dos fuentes nunca se mezclan.
  source: z.enum(["shared", "block_songs"]).nullable().default(null),
  leaderName: z.string().nullable().default(null),
  songs: z.array(worshipSong).max(60).default([]),
});
export type WorshipSong = z.infer<typeof worshipSong>;
export type WorshipView = z.infer<typeof worshipView>;

/** Lo que llega del servidor, o nada: una lectura fallida no rompe la tarjeta. */
export function parseWorshipView(value: unknown): WorshipView | null {
  const parsed = worshipView.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** La lectura del día para esta actividad, solo si es la de Alabanza: se
 *  reconoce por el tipo guardado (S2), nunca por el título. */
export function worshipForBlock(
  view: WorshipView | null | undefined,
  blockTypeId: string | null | undefined,
): WorshipView | null {
  if (!view || !view.hasBlock || !blockTypeId) return null;
  return view.blockTypeId === blockTypeId ? view : null;
}

/** «M sin voz principal»: las canciones que todavía no tienen ninguna voz. */
export function missingVoiceCount(songs: WorshipSong[]) {
  return songs.filter((song) => song.leadIds.length === 0).length;
}

/** Las voces de una canción con los nombres que esta persona puede leer: el
 *  nombre cuando se puede, «Voz asignada» cuando hay voz y no hay nombre, y
 *  «Sin voz» cuando no hay ninguna (los tres estados de siempre). */
export function voiceLabel(
  leadIds: string[],
  people: { id: string; name: string }[],
) {
  const names = leadIds
    .map((id) => people.find((person) => person.id === id)?.name)
    .filter((name): name is string => Boolean(name));
  if (names.length) return names.join(" · ");
  return leadIds.length ? "Voz asignada" : "Sin voz";
}
