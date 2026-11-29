import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { SongLinks } from "@/components/song-links";
import { SongProviderIcon } from "@/components/song-provider-icon";

// El ícono es decorativo: el texto del enlace sigue siendo el nombre accesible.
it("the icon is decorative and names its provider only in data", () => {
  const html = renderToStaticMarkup(
    h(SongProviderIcon, { provider: "Spotify" }),
  );
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain('data-provider="Spotify"');
  expect(html).not.toContain("<title");
});

it("each song link shows its icon and keeps the visible text and safe rel", () => {
  const html = renderToStaticMarkup(
    h(SongLinks, {
      spotifyUrl: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC",
      youtubeUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    }),
  ).replaceAll("<!-- -->", "");
  expect(html).toContain('data-provider="Spotify"');
  expect(html).toContain('data-provider="YouTube"');
  expect(html).toContain("Abrir en Spotify ↗");
  expect(html).toContain("Abrir en YouTube ↗");
  expect(html).toContain('rel="noopener noreferrer"');
});

it("renders nothing when the song has no links", () => {
  expect(renderToStaticMarkup(h(SongLinks, {}))).toBe("");
});
