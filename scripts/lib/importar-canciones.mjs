// Parses the ProPresenter approved-repertoire folder (Creditos.csv + 02-Respaldo-TXT)
// into song records ready for public.songs. Pure functions + a file loader.
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

export const MAX_LYRICS = 20000;
const PENDING = "Crédito pendiente";

/** Minimal RFC 4180 CSV parser (quotes, doubled quotes, newlines inside quotes). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') ((cell += '"'), i++);
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") (row.push(cell), (cell = ""));
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) (row.push(cell), rows.push(row));
  const [head, ...body] = rows;
  return body.map((r) =>
    Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])),
  );
}

/** Same idea as private.normalize_text in the database: lowercase, no accents, single spaces. */
export function normalize(s) {
  return (s ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** LF endings, no trailing spaces, slides separated by exactly one blank line. */
export function cleanLyrics(raw) {
  return raw
    .replace(/^﻿/, "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Same title + author but different lyrics are different arrangements: keep them
 * as separate songs, numbered in file order («Título (2)», «Título (3)»).
 * (add_library_song would merge them, so the importer must not rely on it.)
 */
export function numberRepeats(songs) {
  const seen = new Map();
  return songs.map((s) => {
    const key = `${normalize(s.title)}|${normalize(s.artist)}`;
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    return n === 1 ? s : { ...s, title: `${s.title} (${n})` };
  });
}

export function loadSongs(dir) {
  const rows = parseCsv(readFileSync(join(dir, "Creditos.csv"), "utf8"));
  const songs = rows.map((r) => {
    const txt = join(
      dir,
      "02-Respaldo-TXT",
      r["Archivo"].replace(/\.pro$/, ".txt"),
    );
    const lyrics = existsSync(txt)
      ? cleanLyrics(readFileSync(txt, "utf8"))
      : null;
    const author = r["Autor / compositor"].trim();
    return {
      file: r["Archivo"],
      title: r["Título"].trim(),
      // Pending credit stays empty (owner decision 11/12/2026).
      artist: !author || author === PENDING ? null : author,
      lyrics,
      slides: lyrics ? lyrics.split(/\n\n/).length : 0,
    };
  });
  return numberRepeats(songs);
}

/** Groups by the same key the database uses to detect an existing song (title + artist). */
export function analyze(songs) {
  const problems = [];
  const groups = new Map();
  for (const s of songs) {
    if (!s.title) problems.push({ file: s.file, why: "sin título" });
    if (!s.lyrics) problems.push({ file: s.file, why: "sin letra" });
    else if (s.lyrics.length > MAX_LYRICS)
      problems.push({ file: s.file, why: "letra muy larga" });
    if (s.title.length > 200)
      problems.push({ file: s.file, why: "título > 200" });
    const key = `${normalize(s.title)}|${normalize(s.artist)}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const duplicates = [...groups.values()].filter((g) => g.length > 1);
  const sameTitle = new Map();
  for (const s of songs) {
    const k = normalize(s.title);
    sameTitle.set(k, [...(sameTitle.get(k) ?? []), s]);
  }
  const sharedTitle = [...sameTitle.values()].filter((g) => g.length > 1);
  return { problems, duplicates, sharedTitle };
}

/** Dollar-quoting with a tag that cannot appear inside the text. */
function lit(text) {
  if (text === null) return "null";
  let tag = "s";
  while (text.includes(`$${tag}$`)) tag += "x";
  return `$${tag}$${text}$${tag}$`;
}

/**
 * One idempotent INSERT per song: skipped when the org already has an active song with
 * the same normalized title and author. area_tag is 'music' (owner decision 11/12/2026).
 */
export function toSql(songs, org) {
  const lines = ["begin;"];
  for (const s of songs) {
    lines.push(
      `insert into public.songs(org_id, title, artist, area_tag, lyrics)\n` +
        `select '${org}', ${lit(s.title)}, ${lit(s.artist)}, 'music', ${lit(s.lyrics)}\n` +
        `where not exists (select 1 from public.songs x where x.org_id = '${org}' and x.active\n` +
        `  and private.normalize_text(x.title) = private.normalize_text(${lit(s.title)})\n` +
        `  and private.normalize_text(x.artist) is not distinct from private.normalize_text(${lit(s.artist)}));`,
    );
  }
  lines.push("commit;");
  return lines.join("\n") + "\n";
}
