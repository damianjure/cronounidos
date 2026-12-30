import { safeUrl } from "@/lib/editor/model";
export type SongProvider = "spotify" | "youtube";
export type MediaLink = { label: string; href: string };
// m.youtube.com is what the phone browser copies.
const YOUTUBE_HOSTS = [
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
];
export function songUrl(
  provider: SongProvider,
  value: string | null | undefined,
): string | null {
  const text = value?.trim();
  if (!text) return null;
  const parsed = safeUrl.safeParse(text);
  if (!parsed.success)
    throw new Error("Pegá un enlace que empiece con https://");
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
  else if (YOUTUBE_HOSTS.includes(u.hostname)) {
    if (u.pathname === "/watch") id = u.searchParams.get("v");
    else id = u.pathname.match(/^\/shorts\/([\w-]{11})\/?$/)?.[1] ?? null;
  }
  if (!id || !/^[-\w]{11}$/.test(id))
    throw new Error("Pegá un enlace a un video de YouTube.");
  return `https://www.youtube.com/watch?v=${id}`;
}
// Repertoire playlist (Spotify or YouTube). Normalized to the bare playlist URL;
// anything else is rejected. Single songs keep using songUrl.
export function playlistUrl(value: string | null | undefined): string | null {
  const text = value?.trim();
  if (!text) return null;
  const parsed = safeUrl.safeParse(text);
  if (!parsed.success)
    throw new Error("Pegá un enlace que empiece con https://");
  const u = new URL(text);
  if (u.port) throw new Error("No se admiten puertos personalizados.");
  if (u.hostname === "open.spotify.com") {
    const match = u.pathname.match(
      /^\/(?:intl-[a-z]{2}\/)?playlist\/([A-Za-z0-9]{22})\/?$/,
    );
    if (match) return `https://open.spotify.com/playlist/${match[1]}`;
    throw new Error("Pegá un enlace a una playlist de Spotify.");
  }
  if (YOUTUBE_HOSTS.includes(u.hostname)) {
    const list = u.searchParams.get("list");
    if (
      list &&
      /^[-\w]{10,64}$/.test(list) &&
      (u.pathname === "/playlist" || u.pathname === "/watch")
    )
      return `https://www.youtube.com/playlist?list=${list}`;
    throw new Error("Pegá un enlace a una playlist de YouTube.");
  }
  throw new Error("Pegá una playlist de Spotify o YouTube.");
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
