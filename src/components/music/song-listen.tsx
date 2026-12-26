import { SongProviderIcon } from "@/components/song-provider-icon";
import { songLinks } from "@/lib/media-links";

/** Where to hear a song: only the links it has, nothing when it has none. */
export function SongListen(song: {
  spotifyUrl?: string | null;
  youtubeUrl?: string | null;
}) {
  const links = songLinks(song);
  if (!links.length) return null;
  return (
    <p className="song-listen">
      {links.map(({ label, href }) => (
        <a
          key={label}
          className="touch-link"
          href={href}
          target="_blank"
          rel="noreferrer noopener"
        >
          <SongProviderIcon
            provider={label === "Spotify" ? "Spotify" : "YouTube"}
          />
          {label}
        </a>
      ))}
    </p>
  );
}
