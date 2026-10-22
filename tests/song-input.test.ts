import { expect, it } from "vitest";
import { parseCatalogInput } from "@/lib/editor/catalog-input";
function form(values: Record<string, string>) {
  const f = new FormData();
  f.set("title", "Canción ficticia");
  f.set("active", "on");
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}
it("songs accept an optional tempo and an https lyrics or chords link", () => {
  expect(
    parseCatalogInput(
      "songs",
      form({ bpm: "72", lyricsUrl: "https://example.invalid/acordes" }),
    ),
  ).toMatchObject({ bpm: 72, lyrics_url: "https://example.invalid/acordes" });
  expect(
    parseCatalogInput("songs", form({ bpm: "", lyricsUrl: "" })),
  ).toMatchObject({
    bpm: null,
    lyrics_url: null,
  });
});
it.each([
  [{ bpm: "5" }, "bpm"],
  [{ bpm: "301" }, "bpm"],
  [{ bpm: "rápido" }, "bpm"],
  [{ lyricsUrl: "http://inseguro.example" }, "lyrics_url"],
  [{ lyricsUrl: "https://user:pass@example.invalid" }, "lyrics_url"],
])("rejects %o on %s", (values, path) => {
  try {
    parseCatalogInput("songs", form(values));
    expect.unreachable();
  } catch (error) {
    expect((error as { issues: { path: string[] }[] }).issues[0].path[0]).toBe(
      path,
    );
  }
});
