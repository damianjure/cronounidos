import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

/**
 * «Deshacer» de letras, acordes y repertorio (F5.1, variante A aprobada el
 * 12/12/2026). La base solo deja deshacer la entrada más nueva de la canción o de
 * la reunión, y ya dice si todavía se puede (`canUndo`). Acá solo se lee eso:
 * ningún permiso nuevo, y si la lectura falla el botón no aparece.
 */
export type UndoOffer = {
  entryId: string;
  actorName: string | null;
  at: string;
};

const entry = z.object({
  id: z.uuid(),
  at: z.string(),
  actorName: z.string().nullable().optional(),
  isUndo: z.boolean(),
  canUndo: z.boolean(),
});

/**
 * La única entrada que se puede deshacer: la más nueva, y que no sea ella misma
 * un «deshizo» (deshacer un deshacer sería rehacer, y eso no se ofrece).
 */
export function undoOffer(rows: unknown): UndoOffer | null {
  const list = z.array(z.unknown()).safeParse(rows);
  if (!list.success) return null;
  const first = entry.safeParse(list.data[0]);
  if (!first.success) return null;
  const { id, at, actorName, isUndo, canUndo } = first.data;
  if (!canUndo || isUndo) return null;
  return { entryId: id, actorName: actorName ?? null, at };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** «hace 5 min», «hace 3 h», «ayer», «hace 3 días»; vacío si la fecha no sirve. */
export function agoText(iso: string, now: Date = new Date()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const diff = now.getTime() - then;
  if (diff < MINUTE) return "hace un momento";
  if (diff < HOUR) return `hace ${Math.floor(diff / MINUTE)} min`;
  if (diff < DAY) return `hace ${Math.floor(diff / HOUR)} h`;
  if (diff < 2 * DAY) return "ayer";
  return `hace ${Math.floor(diff / DAY)} días`;
}

async function offer(
  client: SupabaseClient,
  fn: string,
  args: Record<string, unknown>,
) {
  try {
    const { data, error } = await client.rpc(fn, args);
    return error ? null : undoOffer(data);
  } catch {
    return null;
  }
}

/** Quien escribe letras puede deshacer la última; para los demás la base responde Forbidden. */
export function lyricsUndoOffer(
  client: SupabaseClient,
  orgId: string,
  songId: string,
) {
  return offer(client, "list_song_lyrics_history", {
    p_org: orgId,
    p_song: songId,
    p_limit: 1,
  });
}

/** Quien escribe en Música puede deshacer el último cifrado. */
export function chordsUndoOffer(
  client: SupabaseClient,
  orgId: string,
  songId: string,
) {
  return offer(client, "list_song_chords_history", {
    p_org: orgId,
    p_song: songId,
    p_limit: 1,
  });
}

/** Quien escribe en Música puede deshacer el último guardado del repertorio, salvo con el vivo iniciado. */
export function repertoireUndoOffer(client: SupabaseClient, meetingId: string) {
  return offer(client, "list_repertoire_history", { p_meeting: meetingId });
}
