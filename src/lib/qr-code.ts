// QR para sumar a alguien en persona (plan 6.3, DECISIONS 25/11/2026): el
// enlace de un uso se dibuja como código para que la persona que está enfrente
// lo escanee. Codificador propio, sin dependencias: modo byte, corrección de
// errores M y versiones 1 a 9 (hasta 180 caracteres; el enlace de 64 hex más la
// dirección de la app entra de sobra en la versión 7 u 8).
//
// Se dibuja en SVG con `currentColor`: toma el color del tema y no se escribe
// ningún color literal (regla de tokens: src/app/tokens.css es la única fuente).

/** Lo que entra en la versión 9-M: 180 bytes en modo byte. */
export const QR_MAX_BYTES = 180;

type Spec = { total: number; ecc: number; blocks: number[] };

// Version 1..9, corrección M: codewords totales, codewords de corrección por
// bloque y codewords de datos por bloque (los más cortos van primero).
const SPECS: Spec[] = [
  { total: 26, ecc: 10, blocks: [16] },
  { total: 44, ecc: 16, blocks: [28] },
  { total: 70, ecc: 26, blocks: [44] },
  { total: 100, ecc: 18, blocks: [32, 32] },
  { total: 134, ecc: 24, blocks: [43, 43] },
  { total: 172, ecc: 16, blocks: [27, 27, 27, 27] },
  { total: 196, ecc: 18, blocks: [31, 31, 31, 31] },
  { total: 242, ecc: 22, blocks: [38, 38, 39, 39] },
  { total: 292, ecc: 22, blocks: [36, 36, 36, 37, 37] },
];

// Centros de los patrones de alineación (el 6 de la fila/columna de tiempo se
// agrega solo; la versión 1 no lleva).
const ALIGNMENT: number[][] = [
  [],
  [6, 18],
  [6, 22],
  [6, 26],
  [6, 30],
  [6, 34],
  [6, 22, 38],
  [6, 24, 42],
  [6, 26, 46],
];

const MAX_VERSION = SPECS.length;

// Aritmética de GF(256) con el polinomio primitivo 0x11d (x^8+x^4+x^3+x^2+1).
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
}

export function gfMul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];
}

/** Polinomio generador de Reed-Solomon de grado `degree`, con g[0] = 1. */
export function generator(degree: number): number[] {
  let poly = [1];
  for (let i = 0; i < degree; i++) {
    const next = new Array<number>(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], EXP[i]);
    }
    poly = next;
  }
  return poly;
}

/** Los `degree` codewords de corrección de un bloque de datos. */
export function eccFor(data: readonly number[], degree: number): number[] {
  const gen = generator(degree);
  const rem = new Array<number>(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.shift();
    rem.push(0);
    for (let i = 0; i < degree; i++) rem[i] ^= gfMul(gen[i + 1], factor);
  }
  return rem;
}

/** Modo byte: 0100, largo en 8 bits, los bytes, terminador y relleno. */
export function dataCodewords(
  bytes: readonly number[],
  total: number,
): number[] {
  const bits: number[] = [];
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  push(0b0100, 4);
  push(bytes.length, 8);
  for (const byte of bytes) push(byte, 8);
  push(0, Math.min(4, total * 8 - bits.length));
  while (bits.length % 8 !== 0) bits.push(0);
  const out: number[] = [];
  for (let i = 0; i < bits.length; i += 8)
    out.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
  const PAD = [0xec, 0x11];
  for (let i = 0; out.length < total; i++) out.push(PAD[i % 2]);
  return out;
}

/** Los codewords en el orden en que se dibujan: datos y corrección entrelazados. */
export function codewords(bytes: readonly number[], spec: Spec): number[] {
  const data = dataCodewords(
    bytes,
    spec.blocks.reduce((a, b) => a + b, 0),
  );
  const blocks: number[][] = [];
  const eccBlocks: number[][] = [];
  let at = 0;
  for (const length of spec.blocks) {
    const block = data.slice(at, at + length);
    at += length;
    blocks.push(block);
    eccBlocks.push(eccFor(block, spec.ecc));
  }
  const out: number[] = [];
  const longest = Math.max(...spec.blocks);
  for (let i = 0; i < longest; i++)
    for (const block of blocks) if (i < block.length) out.push(block[i]);
  for (let i = 0; i < spec.ecc; i++)
    for (const block of eccBlocks) out.push(block[i]);
  return out;
}

class Grid {
  readonly size: number;
  readonly version: number;
  readonly dark: boolean[][];
  readonly fixed: boolean[][];
  constructor(version: number) {
    this.version = version;
    this.size = version * 4 + 17;
    this.dark = Array.from({ length: this.size }, () =>
      new Array<boolean>(this.size).fill(false),
    );
    this.fixed = Array.from({ length: this.size }, () =>
      new Array<boolean>(this.size).fill(false),
    );
  }
  /** Módulo del patrón (no se enmascara). */
  set(x: number, y: number, value: boolean) {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return;
    this.dark[y][x] = value;
    this.fixed[y][x] = true;
  }
}

const bit = (value: number, index: number) => ((value >>> index) & 1) !== 0;

/** BCH(15,5) del formato, con la máscara fija de la especificación. */
export function formatBits(mask: number): number {
  // Nivel M = 00 en los dos bits altos del formato.
  const data = mask;
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | rem) ^ 0x5412;
}

/** BCH(18,6) de la versión (solo desde la 7). */
export function versionBits(version: number): number {
  let rem = version;
  for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  return (version << 12) | rem;
}

function drawFormat(g: Grid, mask: number) {
  const bits = formatBits(mask);
  for (let i = 0; i <= 5; i++) g.set(8, i, bit(bits, i));
  g.set(8, 7, bit(bits, 6));
  g.set(8, 8, bit(bits, 7));
  g.set(7, 8, bit(bits, 8));
  for (let i = 9; i < 15; i++) g.set(14 - i, 8, bit(bits, i));
  for (let i = 0; i < 8; i++) g.set(g.size - 1 - i, 8, bit(bits, i));
  for (let i = 8; i < 15; i++) g.set(8, g.size - 15 + i, bit(bits, i));
  g.set(8, g.size - 8, true); // módulo oscuro, siempre encendido
}

function drawFinder(g: Grid, cx: number, cy: number) {
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const distance = Math.max(Math.abs(dx), Math.abs(dy));
      g.set(cx + dx, cy + dy, distance !== 2 && distance !== 4);
    }
}

function drawAlignment(g: Grid, cx: number, cy: number) {
  for (let dy = -2; dy <= 2; dy++)
    for (let dx = -2; dx <= 2; dx++)
      g.set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
}

function drawPatterns(g: Grid) {
  for (let i = 0; i < g.size; i++) {
    g.set(6, i, i % 2 === 0); // tiempo vertical
    g.set(i, 6, i % 2 === 0); // tiempo horizontal
  }
  drawFinder(g, 3, 3);
  drawFinder(g, g.size - 4, 3);
  drawFinder(g, 3, g.size - 4);
  const centres = ALIGNMENT[g.version - 1];
  const last = centres.length - 1;
  for (let i = 0; i < centres.length; i++)
    for (let j = 0; j < centres.length; j++) {
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === last) ||
        (i === last && j === 0)
      )
        continue;
      drawAlignment(g, centres[j], centres[i]);
    }
  drawFormat(g, 0);
  if (g.version >= 7) {
    const bits = versionBits(g.version);
    for (let i = 0; i < 18; i++) {
      const value = bit(bits, i);
      const a = g.size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      g.set(a, b, value);
      g.set(b, a, value);
    }
  }
}

/** El orden en zigzag de los datos: dos columnas a la vez, de abajo arriba. */
export function placementOrder(g: Grid): [number, number][] {
  const order: [number, number][] = [];
  for (let right = g.size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5; // la columna de tiempo no lleva datos
    for (let step = 0; step < g.size; step++) {
      for (let c = 0; c < 2; c++) {
        const x = right - c;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? g.size - 1 - step : step;
        if (!g.fixed[y][x]) order.push([x, y]);
      }
    }
  }
  return order;
}

function drawCodewords(g: Grid, words: readonly number[]) {
  const order = placementOrder(g);
  const bits: number[] = [];
  for (const word of words)
    for (let i = 7; i >= 0; i--) bits.push((word >>> i) & 1);
  for (let i = 0; i < order.length; i++) {
    const [x, y] = order[i];
    g.dark[y][x] = i < bits.length ? bits[i] === 1 : false;
  }
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

function applyMask(g: Grid, mask: number) {
  const test = MASKS[mask];
  for (let y = 0; y < g.size; y++)
    for (let x = 0; x < g.size; x++)
      if (!g.fixed[y][x] && test(x, y)) g.dark[y][x] = !g.dark[y][x];
}

/** Puntaje de la especificación (N1 a N4): se elige la máscara más legible. */
export function penalty(dark: readonly boolean[][]): number {
  const size = dark.length;
  let score = 0;
  const run = (line: readonly boolean[]) => {
    let total = 0;
    let length = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) {
        length++;
        continue;
      }
      if (length >= 5) total += 3 + (length - 5);
      length = 1;
    }
    return total;
  };
  for (let i = 0; i < size; i++) {
    score += run(dark[i]);
    score += run(dark.map((row) => row[i]));
  }
  for (let y = 0; y < size - 1; y++)
    for (let x = 0; x < size - 1; x++) {
      const value = dark[y][x];
      if (
        value === dark[y][x + 1] &&
        value === dark[y + 1][x] &&
        value === dark[y + 1][x + 1]
      )
        score += 3;
    }
  // 1:1:3:1:1 con cuatro módulos claros de un lado.
  const finder = [true, false, true, true, true, false, true];
  const matches = (line: readonly boolean[], at: number) => {
    for (let i = 0; i < 7; i++) if (line[at + i] !== finder[i]) return false;
    const before = [1, 2, 3, 4].every((k) => at - k < 0 || !line[at - k]);
    const after = [7, 8, 9, 10].every(
      (k) => at + k >= line.length || !line[at + k],
    );
    return before || after;
  };
  const lines = [
    ...dark,
    ...Array.from({ length: size }, (_, x) => dark.map((row) => row[x])),
  ];
  for (const line of lines)
    for (let at = 0; at + 7 <= line.length; at++)
      if (matches(line, at)) score += 40;
  const total = size * size;
  const on = dark.reduce((sum, row) => sum + row.filter(Boolean).length, 0);
  score += Math.floor(Math.abs((on * 100) / total - 50) / 5) * 10;
  return score;
}

export type QrCode = {
  size: number;
  version: number;
  mask: number;
  dark: boolean[][];
};

/** El código del texto, con el tope de versiones y la máscara más prolija. */
export function qrCode(text: string): QrCode {
  const bytes = Array.from(new TextEncoder().encode(text));
  if (bytes.length === 0) throw new Error("El QR necesita un texto.");
  if (bytes.length > QR_MAX_BYTES)
    throw new Error("El enlace es demasiado largo para el QR.");
  const version =
    SPECS.findIndex(
      (spec) => bytes.length <= spec.blocks.reduce((a, b) => a + b, 0) - 2,
    ) + 1;
  if (version < 1 || version > MAX_VERSION)
    throw new Error("El enlace es demasiado largo para el QR.");
  const spec = SPECS[version - 1];
  const words = codewords(bytes, spec);
  let best: { score: number; mask: number; dark: boolean[][] } | null = null;
  for (let mask = 0; mask < 8; mask++) {
    const trial = new Grid(version);
    drawPatterns(trial);
    drawCodewords(trial, words);
    applyMask(trial, mask);
    drawFormat(trial, mask);
    const score = penalty(trial.dark);
    if (!best || score < best.score) best = { score, mask, dark: trial.dark };
  }
  if (!best) throw new Error("No se pudo dibujar el QR.");
  const size = version * 4 + 17;
  return { size, version, mask: best.mask, dark: best.dark };
}

/** El código como SVG: un solo camino, un rectángulo por tramo encendido. */
export function qrSvg(code: QrCode): { size: number; path: string } {
  const parts: string[] = [];
  for (let y = 0; y < code.size; y++) {
    let x = 0;
    while (x < code.size) {
      if (!code.dark[y][x]) {
        x++;
        continue;
      }
      let length = 1;
      while (x + length < code.size && code.dark[y][x + length]) length++;
      parts.push(`M${x} ${y}h${length}v1h-${length}z`);
      x += length;
    }
  }
  return { size: code.size, path: parts.join("") };
}

/** Atajo para la pantalla: el texto convertido en SVG. */
export function qrSvgFor(text: string) {
  return qrSvg(qrCode(text));
}
