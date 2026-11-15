import { describe, it, expect } from "vitest";
import { playlistUrl, songUrl } from "@/lib/media-links";

describe("enlace de playlist del repertorio", () => {
  it("normaliza Spotify sin tracking ni idioma", () =>
    expect(
      playlistUrl(
        "https://open.spotify.com/intl-es/playlist/1234567890123456789012?si=x",
      ),
    ).toBe("https://open.spotify.com/playlist/1234567890123456789012"));
  it.each([
    "https://www.youtube.com/playlist?list=PLabcdefghijk1234",
    "https://music.youtube.com/playlist?list=PLabcdefghijk1234&si=x",
    "https://m.youtube.com/playlist?list=PLabcdefghijk1234",
    "https://www.youtube.com/watch?v=abcdefghijk&list=PLabcdefghijk1234",
  ])("normaliza YouTube %s", (u) =>
    expect(playlistUrl(u)).toBe(
      "https://www.youtube.com/playlist?list=PLabcdefghijk1234",
    ),
  );
  it("acepta vacío como null", () => {
    expect(playlistUrl("  ")).toBeNull();
    expect(playlistUrl(null)).toBeNull();
  });
  it.each([
    "javascript:alert(1)",
    "http://open.spotify.com/playlist/1234567890123456789012",
    "https://open.spotify.com.evil.test/playlist/1234567890123456789012",
    "https://open.spotify.com/track/1234567890123456789012",
    "https://open.spotify.com:444/playlist/1234567890123456789012",
    "https://x@open.spotify.com/playlist/1234567890123456789012",
    "https://youtube.com.evil.test/playlist?list=PLabcdefghijk1234",
    "https://www.youtube.com/playlist?list=bad!",
    "https://www.youtube.com/watch?v=abcdefghijk",
    "https://example.com/playlist/1234567890123456789012",
  ])("rechaza %s", (u) => expect(() => playlistUrl(u)).toThrow());
  it("no cambia la regla de canciones sueltas", () =>
    expect(() =>
      songUrl(
        "spotify",
        "https://open.spotify.com/playlist/1234567890123456789012",
      ),
    ).toThrow());
});
