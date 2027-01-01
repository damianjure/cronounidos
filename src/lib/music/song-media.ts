import { z } from "zod";
import { songUrl } from "@/lib/media-links";

// BPM and the Spotify/YouTube links of a song: the only fields Música edits on
// its own (title, lyrics and removal keep their owners).
const providerUrl = (provider: "spotify" | "youtube") =>
  z
    .string()
    .nullable()
    .transform((value, ctx) => {
      try {
        return songUrl(provider, value);
      } catch {
        ctx.addIssue({ code: "custom", message: "Enlace inválido." });
        return z.NEVER;
      }
    });

export const songBpm = z.coerce.number().int().min(20).max(300).nullable();

const songMedia = z.object({
  id: z.uuid(),
  bpm: songBpm,
  spotify: providerUrl("spotify"),
  youtube: providerUrl("youtube"),
});

export function parseSongMedia(form: FormData) {
  const nullable = (name: string) =>
    String(form.get(name) || "").trim() || null;
  return songMedia.parse({
    id: form.get("id"),
    bpm: nullable("bpm"),
    spotify: nullable("spotifyUrl"),
    youtube: nullable("youtubeUrl"),
  });
}
