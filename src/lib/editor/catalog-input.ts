import { z } from "zod";
import { songUrl } from "@/lib/media-links";
import { safeUrl } from "./model";

export const catalogKind = z.enum([
  "series",
  "songs",
  "announcements",
  "messages",
  "resources",
]);
export type CatalogKind = z.infer<typeof catalogKind>;

const title = z.string().trim().min(1).max(200);
const optionalText = z.string().trim().max(12000).nullable();
const optionalUuid = z.uuid().nullable();
const providerUrl = (provider: "spotify" | "youtube") =>
  z
    .string()
    .nullable()
    .transform((value, ctx) => {
      try {
        return songUrl(provider, value);
      } catch {
        ctx.addIssue({
          code: "custom",
          message: "Enlace de proveedor inválido.",
        });
        return z.NEVER;
      }
    });

export function parseCatalogInput(kind: CatalogKind, form: FormData) {
  const text = (name: string) => String(form.get(name) || "").trim();
  const nullable = (name: string) => text(name) || null;
  const common = { title: text("title") };
  switch (kind) {
    case "series":
      return z.object({ title }).parse(common);
    case "songs":
      return z
        .object({
          title,
          artist: optionalText,
          active: z.boolean(),
          spotify_url: providerUrl("spotify"),
          youtube_url: providerUrl("youtube"),
          // Sin el campo en el formulario no se toca: se edita en «Acordes».
          bpm: z.coerce.number().int().min(20).max(300).nullable().optional(),
          area_tag: z.enum(["music", "choir", "both"]).optional(),
          lyrics_url: safeUrl.nullable(),
        })
        .parse({
          ...common,
          artist: nullable("artist"),
          spotify_url: nullable("spotifyUrl"),
          youtube_url: nullable("youtubeUrl"),
          bpm: form.has("bpm") ? nullable("bpm") : undefined,
          area_tag: form.has("tag") ? text("tag") : undefined,
          lyrics_url: nullable("lyricsUrl"),
          active: form.get("active") === "on",
        });
    case "announcements":
      return z
        .object({ title, description: optionalText, active: z.boolean() })
        .parse({
          ...common,
          description: nullable("description"),
          active: form.get("active") === "on",
        });
    case "messages":
      return z
        .object({
          title,
          series_id: optionalUuid,
          slides_url: safeUrl.nullable(),
        })
        .parse({
          ...common,
          series_id: nullable("seriesId"),
          slides_url: nullable("slidesUrl"),
        });
    case "resources":
      return z
        .object({
          title,
          url: safeUrl,
          resource_type: z.enum(["link", "image", "slide", "document"]),
          note: z.string().max(500).nullable(),
        })
        .parse({
          ...common,
          url: text("url"),
          resource_type: text("resourceType"),
          note: nullable("note"),
        });
  }
}
