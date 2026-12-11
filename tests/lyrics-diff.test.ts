import { describe, expect, it } from "vitest";
import { hasLyricsChange, lyricsDiff } from "@/lib/music/lyrics-diff";

describe("lyricsDiff", () => {
  it("marks only the changed line and keeps the rest as is", () => {
    expect(lyricsDiff("uno\ndos\ntres", "uno\nDOS\ntres")).toEqual([
      { kind: "same", text: "uno" },
      { kind: "removed", text: "dos" },
      { kind: "added", text: "DOS" },
      { kind: "same", text: "tres" },
    ]);
  });

  it("shows an added slide and its blank separator", () => {
    const d = lyricsDiff("a\n\nb", "a\n\nb\n\nc");
    expect(d.filter((l) => l.kind === "added").map((l) => l.text)).toEqual([
      "",
      "c",
    ]);
    expect(d.some((l) => l.kind === "removed")).toBe(false);
  });

  it("treats CRLF and LF as the same line break", () => {
    const d = lyricsDiff("uno\ndos\n\ntres", "uno\r\nDOS\r\n\r\ntres");
    expect(d.filter((l) => l.kind !== "same")).toEqual([
      { kind: "removed", text: "dos" },
      { kind: "added", text: "DOS" },
    ]);
  });

  it("reports no change for equal texts and for a missing previous version", () => {
    expect(hasLyricsChange(lyricsDiff("x\ny", "x\ny"))).toBe(false);
    expect(lyricsDiff("", "hola").map((l) => l.kind)).toEqual([
      "removed",
      "added",
    ]);
  });
});
