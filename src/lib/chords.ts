/**
 * 7.4 · «Acordes por canción con transponer» (DECISIONS 25/11/2026).
 *
 * Los acordes se guardan una vez en la canción y cada reunión elige solo el
 * tono: este módulo es la cuenta. El cifrado es texto con los acordes entre
 * corchetes dentro de la letra y las secciones en líneas que empiezan con `#`:
 *
 *   # Intro
 *   [C] [G] [Am] [F]
 *   # Verso 1
 *   [C]Cuán grande es [G]Él
 *
 * Transportar mueve solo lo que está entre corchetes (fundamental y bajo) y
 * conserva el cifrado tal cual (`m7b5`, `sus4`, `add9`…). Todo lo demás —letra y
 * secciones— queda igual. Si un corchete no tiene un acorde que se entienda, no
 * se devuelve un texto a medias: se falla cerrado y se dice qué y en qué línea.
 */

/** Las fundamentales que se ofrecen al elegir el tono, con su nombre habitual. */
const KEY_ROOTS = [
  "C",
  "C#",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "F#",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
] as const;

/** Los tonos que puede elegir una reunión: mayor y menor de cada fundamental. */
export const SONG_KEYS: readonly string[] = KEY_ROOTS.flatMap((root) => [
  root,
  `${root}m`,
]);

/** Mismo tope que el de la base para el cifrado de una canción. */
export const MAX_CHORDS = 20000;

/** Un tono escrito con las dos enarmonías que usa el repertorio. */
export function isSongKey(value: unknown): value is string {
  return typeof value === "string" && SONG_KEYS.includes(value);
}

const NATURAL: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const SHARP_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];
const FLAT_NAMES = [
  "C",
  "Db",
  "D",
  "Eb",
  "E",
  "F",
  "Gb",
  "G",
  "Ab",
  "A",
  "Bb",
  "B",
];
/** Los tonos que se escriben con bemoles; el resto, con sostenidos. */
const FLAT_KEYS = new Set(["F", "Bb", "Eb", "Ab", "Db", "Gb"]);

export type Spell = "sharp" | "flat";

/** El tono de una fundamental sin el `m` final. */
function keyRoot(key: string) {
  return key.endsWith("m") ? key.slice(0, -1) : key;
}

/** Cómo se escribe cada semitono en el tono elegido: un solo criterio por tono. */
function spellFor(key: string): Spell {
  return FLAT_KEYS.has(keyRoot(key)) ? "flat" : "sharp";
}

/** Clase de altura (0–11) de una fundamental con su alteración, o null. */
function pitchClassOf(name: string): number | null {
  const match = /^([A-G])([#b]?)$/.exec(name);
  if (!match) return null;
  const base = NATURAL[match[1]];
  const shift = match[2] === "#" ? 1 : match[2] === "b" ? -1 : 0;
  return (base + shift + 12) % 12;
}

export type Chord = { root: string; suffix: string; bass: string | null };

const SUFFIX =
  /^(maj|min|dim|aug|sus|add|no|alt|m|M|°|ø|Δ|\+|-|#|b|\d|\(|\)|,)*$/;

/**
 * Lee un acorde: fundamental, alteración, cifrado y bajo opcional. Devuelve
 * null cuando el texto no es un acorde, para que quien llama decida (acá se
 * falla cerrado en vez de adivinar).
 */
export function parseChord(token: string): Chord | null {
  const text = token.trim();
  const match = /^([A-G])([#b]{1,2})?([^/]*)(?:\/([A-G])([#b]{1,2})?)?$/.exec(
    text,
  );
  if (!match) return null;
  const [, root, accidental = "", suffix, bassRoot, bassAccidental = ""] =
    match;
  // Una doble alteración no es parte de este repertorio.
  if (accidental.length > 1 || bassAccidental.length > 1) return null;
  if (!SUFFIX.test(suffix)) return null;
  const bass = bassRoot ? `${bassRoot}${bassAccidental}` : null;
  if (bass && pitchClassOf(bass) === null) return null;
  return { root: `${root}${accidental}`, suffix, bass };
}

/** Semitonos de `from` a `to` subiendo (0–11), o null si algún tono no existe. */
export function semitonesBetween(from: string, to: string): number | null {
  if (!isSongKey(from) || !isSongKey(to)) return null;
  const a = pitchClassOf(keyRoot(from));
  const b = pitchClassOf(keyRoot(to));
  if (a === null || b === null) return null;
  return (b - a + 12) % 12;
}

function nameFor(pitch: number, spell: Spell) {
  return (spell === "flat" ? FLAT_NAMES : SHARP_NAMES)[pitch];
}

/**
 * Transporta un acorde la cantidad de semitonos pedida (cualquier entero: se da
 * la vuelta pasada la octava). El cifrado y el bajo se conservan.
 */
export function transposeChord(
  token: string,
  steps: number,
  spell: Spell,
): string | null {
  const chord = parseChord(token);
  if (!chord) return null;
  const root = pitchClassOf(chord.root);
  if (root === null) return null;
  const move = (pitch: number) => (pitch + (steps % 12) + 12) % 12;
  const rootName = nameFor(move(root), spell);
  const bass = chord.bass ? pitchClassOf(chord.bass) : null;
  return `${rootName}${chord.suffix}${bass === null ? "" : `/${nameFor(move(bass), spell)}`}`;
}

export type TransposedChart =
  | { ok: true; chart: string; steps: number }
  | {
      ok: false;
      chart: null;
      reason: "invalid-key" | "invalid-chord" | "brackets";
      /** El texto del corchete que no se entendió. */
      token?: string;
      /** La línea (1-based) donde está el problema. */
      line?: number;
    };

/** Una sección del cifrado: su nombre (`# Intro`) y sus líneas. */
export type ChartSection = { title: string | null; lines: string[] };

const SECTION = /^#{1,6}\s*(.*)$/;

/**
 * Las líneas del cifrado. Un formulario manda su texto con `\r\n` y así quedó
 * guardado en canciones que ya existen: se lee igual, sin tocar lo guardado.
 */
function chartLines(chart: string) {
  return chart.split(/\r\n?|\n/);
}

/**
 * Transporta el cifrado completo de `from` a `to`. Sin los dos tonos no hay
 * transporte: se devuelve el mismo texto y `steps` 0.
 */
export function transposeChart(
  chart: string,
  from: string | null | undefined,
  to: string | null | undefined,
): TransposedChart {
  const fromKey = (from ?? "").trim();
  const toKey = (to ?? "").trim();
  if (!fromKey || !toKey) return { ok: true, chart, steps: 0 };
  const steps = semitonesBetween(fromKey, toKey);
  if (steps === null) {
    return { ok: false, chart: null, reason: "invalid-key" };
  }
  const spell = spellFor(toKey);
  const lines = chartLines(chart);
  const output: string[] = [];
  for (const [index, line] of lines.entries()) {
    if (SECTION.test(line)) {
      output.push(line);
      continue;
    }
    const moved = transposeLine(line, steps, spell, index + 1);
    if (!moved.ok) return moved;
    output.push(moved.line);
  }
  return { ok: true, chart: output.join("\n"), steps };
}

function transposeLine(
  line: string,
  steps: number,
  spell: Spell,
  number: number,
): { ok: true; line: string } | Extract<TransposedChart, { ok: false }> {
  let out = "";
  let at = 0;
  for (;;) {
    const open = line.indexOf("[", at);
    const closeBefore = line.indexOf("]", at);
    if (closeBefore !== -1 && (open === -1 || closeBefore < open))
      return { ok: false, chart: null, reason: "brackets", line: number };
    if (open === -1) return { ok: true, line: out + line.slice(at) };
    const close = line.indexOf("]", open + 1);
    if (close === -1)
      return { ok: false, chart: null, reason: "brackets", line: number };
    const token = line.slice(open + 1, close);
    if (!token.trim() || token.includes("["))
      return { ok: false, chart: null, reason: "brackets", line: number };
    const moved = transposeChord(token, steps, spell);
    if (moved === null)
      return {
        ok: false,
        chart: null,
        reason: "invalid-chord",
        token: token.trim(),
        line: number,
      };
    out += `${line.slice(at, open)}[${moved}]`;
    at = close + 1;
  }
}

/**
 * Parte el cifrado en secciones para dibujarlo: lo que va antes de la primera
 * sección queda con `title: null`; las líneas en blanco de los bordes no cuentan.
 */
export function chartSections(chart: string): ChartSection[] {
  const sections: ChartSection[] = [];
  let current: ChartSection | null = null;
  for (const line of chartLines(chart)) {
    const header = SECTION.exec(line);
    if (header) {
      pushSection(sections, current);
      current = { title: header[1].trim() || null, lines: [] };
      continue;
    }
    if (!current) current = { title: null, lines: [] };
    current.lines.push(line);
  }
  pushSection(sections, current);
  return sections;
}

function pushSection(sections: ChartSection[], section: ChartSection | null) {
  if (!section) return;
  const lines = [...section.lines];
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (!lines.length) return;
  sections.push({ title: section.title, lines });
}
