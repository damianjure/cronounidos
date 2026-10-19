import { safeUrl } from "@/lib/editor/model";
export type SongProvider = "spotify" | "youtube";
export type MediaLink = { label: string; href: string };
export function songUrl(
  provider: SongProvider,
  value: string | null | undefined,
): string | null {
  const text = value?.trim();
  if (!text) return null;
  const parsed = safeUrl.safeParse(text);
  if (!parsed.success) throw new Error("Usá un enlace HTTPS válido.");
  const u = new URL(text);
  if (u.port) throw new Error("No se admiten puertos personalizados.");
  if (provider === "spotify") {
    const match = u.pathname.match(
      /^\/(?:intl-[a-z]{2}\/)?track\/([A-Za-z0-9]{22})\/?$/,
    );
    if (u.hostname !== "open.spotify.com" || !match)
      throw new Error(
        "Pegá un enlace a una canción de Spotify, no a una playlist.",
      );
    return `https://open.spotify.com/track/${match[1]}`;
  }
  let id: string | null = null;
  if (u.hostname === "youtu.be")
    id = u.pathname.match(/^\/([\w-]{11})\/?$/)?.[1] ?? null;
  else if (
    ["youtube.com", "www.youtube.com", "music.youtube.com"].includes(u.hostname)
  ) {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else id = u.pathname.match(/^\/shorts\/([\w-]{11})\/?$/)?.[1] ?? null;
  }
  if (!id || !/^[-\w]{11}$/.test(id))
    throw new Error("Pegá un enlace a un video de YouTube.");
  return `https://www.youtube.com/watch?v=${id}`;
}
export function songLinks(item: {
  spotifyUrl?: string | null;
  youtubeUrl?: string | null;
}): MediaLink[] {
  return (["spotify", "youtube"] as const).flatMap((provider) => {
    try {
      const href = songUrl(
        provider,
        provider === "spotify" ? item.spotifyUrl : item.youtubeUrl,
      );
      return href
        ? [{ label: provider === "spotify" ? "Spotify" : "YouTube", href }]
        : [];
    } catch {
      return [];
    }
  });
}
export function externalService(value: string): string {
  if (!safeUrl.safeParse(value).success) return "Enlace no válido";
  const host = new URL(value).hostname;
  if (["drive.google.com", "docs.google.com"].includes(host))
    return "Google Drive";
  if (["canva.com", "www.canva.com", "canva.link"].includes(host))
    return "Canva";
  return "Enlace externo";
}
