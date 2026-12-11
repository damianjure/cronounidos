// ProPresenter imports a plain .txt (File > Import > File…) and starts a new slide
// at every blank line, so the export is the lyrics with exactly one blank line
// between slides, LF line endings and no trailing spaces.
export function formatForProPresenter(lyrics: string): string {
  return (
    lyrics
      .replace(/^﻿/, "")
      .replace(/\r\n?/g, "\n")
      .split("\n")
      .map((line) => line.trimEnd())
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  );
}

// File name safe on macOS and Windows; the title stays readable.
export function proPresenterFileName(title: string): string {
  const clean = title
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
  return `${clean || "Canción"}.txt`;
}
