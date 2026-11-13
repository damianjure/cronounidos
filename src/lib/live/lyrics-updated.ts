import { z } from "zod";

// «Letra actualizada» en el vivo (E20 T6): canciones del repertorio cuya letra
// se corrigió después de empezar la reunión.
export const lyricsUpdates = z.array(
  z.object({ songId: z.uuid(), title: z.string(), at: z.string() }),
);
export type LyricsUpdate = z.infer<typeof lyricsUpdates>[number];

export function lyricsUpdatedText(updates: LyricsUpdate[]): string | null {
  if (updates.length === 0) return null;
  return `Letra actualizada: ${updates.map((u) => u.title).join(", ")}`;
}
