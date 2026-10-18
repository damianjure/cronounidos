import { songLinks } from "@/lib/media-links";
export function SongLinks({
  spotifyUrl,
  youtubeUrl,
}: {
  spotifyUrl?: string | null;
  youtubeUrl?: string | null;
}) {
  const links = songLinks({ spotifyUrl, youtubeUrl });
  if (!links.length) return null;
  return (
    <div className="editor-toolbar">
      {links.map((link) => (
        <a
          className="button button-outline"
          key={link.label}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
        >
          Abrir en {link.label} ↗
        </a>
      ))}
    </div>
  );
}
