import { expect, it } from "vitest";
import { lyricsUpdatedText, lyricsUpdates } from "@/lib/live/lyrics-updated";

// V2 E20 T6: señal «Letra actualizada» del vivo.
const song = "11111111-1111-4111-8111-111111111111";
it("sin correcciones no muestra nada", () => {
  expect(lyricsUpdatedText([])).toBeNull();
});
it("nombra las canciones corregidas", () => {
  const parsed = lyricsUpdates.parse([
    { songId: song, title: "Canción Uno", at: "2026-11-15T13:00:00Z" },
  ]);
  expect(lyricsUpdatedText(parsed)).toBe("Letra actualizada: Canción Uno");
});
it("rechaza una forma inesperada", () => {
  expect(lyricsUpdates.safeParse([{ title: "x" }]).success).toBe(false);
});
