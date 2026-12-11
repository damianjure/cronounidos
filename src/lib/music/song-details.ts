import { z } from "zod";

// Title and artist of a song, for whoever loads songs (DECISIONS 10/12/2026).
const songDetails = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(200),
  artist: z.string().trim().max(200).nullable(),
});

export function parseSongDetails(form: FormData) {
  return songDetails.parse({
    id: form.get("id"),
    title: String(form.get("title") ?? ""),
    artist: String(form.get("artist") || "").trim() || null,
  });
}
