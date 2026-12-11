import { hasLyricsChange, lyricsDiff } from "@/lib/music/lyrics-diff";

// «Qué cambió»: the corrected lyric with the lines that were added or removed
// marked, so Multimedia updates only what changed. Closed by default.
export function LyricsChange({
  previous,
  current,
  by,
}: {
  previous: string | null | undefined;
  current: string | null | undefined;
  by?: string | null;
}) {
  if (previous == null || current == null) return null;
  const lines = lyricsDiff(previous, current);
  if (!hasLyricsChange(lines)) return null;
  return (
    <details className="lyrics-change">
      <summary>Qué cambió{by ? ` · ${by}` : ""}</summary>
      <pre className="lyrics-diff">
        {lines.map((l, i) =>
          l.kind === "added" ? (
            <ins key={i}>{l.text || " "}</ins>
          ) : l.kind === "removed" ? (
            <del key={i}>{l.text || " "}</del>
          ) : (
            <span key={i}>{l.text || " "}</span>
          ),
        )}
      </pre>
    </details>
  );
}
