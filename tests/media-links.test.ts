import { describe, it, expect } from "vitest";
import { songUrl, songLinks, externalService } from "@/lib/media-links";
import { parseCatalogInput } from "@/lib/editor/catalog-input";
describe("enlaces de canciones y recursos", () => {
  it("normaliza Spotify sin tracking ni idioma", () =>
    expect(
      songUrl(
        "spotify",
        "https://open.spotify.com/intl-es/track/1234567890123456789012?si=test",
      ),
    ).toBe("https://open.spotify.com/track/1234567890123456789012"));
  it.each([
    "https://youtu.be/abcdefghijk?t=30",
    "https://www.youtube.com/watch?v=abcdefghijk&list=test",
    "https://music.youtube.com/watch?v=abcdefghijk",
    "https://m.youtube.com/watch?v=abcdefghijk",
    "https://youtube.com/shorts/abcdefghijk",
  ])("normaliza YouTube %s", (u) =>
    expect(songUrl("youtube", u)).toBe(
      "https://www.youtube.com/watch?v=abcdefghijk",
    ),
  );
  it.each([
    "javascript:alert(1)",
    "http://youtube.com/watch?v=abcdefghijk",
    "https://youtube.com.evil.test/watch?v=abcdefghijk",
    "https://x@youtUbe.com/watch?v=abcdefghijk",
    "https://youtube.com:444/watch?v=abcdefghijk",
    "https://youtube.com/watch?v=bad",
    "https://www.youtube.com/playlist?list=test",
  ])("rechaza enlace engañoso o no canción %s", (u) =>
    expect(() => songUrl("youtube", u)).toThrow(),
  );
  it("rechaza playlist Spotify y acepta vacío como null", () => {
    expect(() =>
      songUrl(
        "spotify",
        "https://open.spotify.com/playlist/1234567890123456789012",
      ),
    ).toThrow();
    expect(songUrl("spotify", " ")).toBeNull();
  });
  it("proyección defensiva ignora URLs corruptas de la base", () =>
    expect(
      songLinks({
        spotifyUrl: "javascript:bad",
        youtubeUrl: "https://youtu.be/abcdefghijk",
      }),
    ).toEqual([
      { label: "YouTube", href: "https://www.youtube.com/watch?v=abcdefghijk" },
    ]));
  it("identifica Drive y Canva por host exacto sin otorgar permisos", () => {
    expect(
      externalService(
        "https://drive.google.com/file/d/ficticio/view?resourcekey=test",
      ),
    ).toBe("Google Drive");
    expect(externalService("https://www.canva.com/design/ficticio/view")).toBe(
      "Canva",
    );
    expect(externalService("https://drive.google.com.evil.test/test")).toBe(
      "Enlace externo",
    );
  });
  it("guarda URLs como columnas, no custom fields", () => {
    const f = new FormData();
    f.set("title", "Canción ficticia");
    f.set("youtubeUrl", "https://youtu.be/abcdefghijk");
    expect(parseCatalogInput("songs", f)).toMatchObject({
      spotify_url: null,
      youtube_url: "https://www.youtube.com/watch?v=abcdefghijk",
    });
  });
});

it("reconoce el dominio corto de Canva sin resolverlo en servidor", () =>
  expect(externalService("https://canva.link/ejemplo-ficticio")).toBe("Canva"));
