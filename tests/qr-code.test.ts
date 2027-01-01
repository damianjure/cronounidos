import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  QR_MAX_BYTES,
  formatBits,
  qrCode,
  qrSvgFor,
  versionBits,
  type QrCode,
} from "@/lib/qr-code";

// Plan 6.3 · el QR es el enlace de un uso dibujado como código. El codificador
// es propio (sin dependencias). Como no hay lector de QR en el proyecto, acá se
// lo comprueba al revés: un lector de prueba independiente lee la matriz como la
// leería un teléfono y devuelve el texto. Además verifica los síndromes de
// Reed-Solomon (si la corrección de errores estuviera mal, no darían cero) y el
// BCH del formato calculado por división de polinomios, no por la fórmula del
// codificador.
const token = "b".repeat(64);
const urls = [
  `http://127.0.0.1:3000/unirse?t=${token}`,
  `https://cronounidos.vercel.app/unirse?t=${token}`,
  `https://app.example.invalid/crono/unirse?t=${token}`,
];

type Spec = { total: number; ecc: number; blocks: number[] };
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
const ALIGN: number[][] = [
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
/** Módulos que no llevan datos: patrones, tiempo, formato y versión. */
function functionMap(version: number) {
  const size = version * 4 + 17;
  const fn = Array.from({ length: size }, () =>
    new Array<boolean>(size).fill(false),
  );
  const mark = (x: number, y: number) => {
    if (x >= 0 && y >= 0 && x < size && y < size) fn[y][x] = true;
  };
  for (let i = 0; i < size; i++) {
    mark(6, i);
    mark(i, 6);
  }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) mark(cx + dx, cy + dy);
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);
  const centres = ALIGN[version - 1];
  const last = centres.length - 1;
  for (let i = 0; i < centres.length; i++)
    for (let j = 0; j < centres.length; j++) {
      if (
        (i === 0 && j === 0) ||
        (i === 0 && j === last) ||
        (i === last && j === 0)
      )
        continue;
      for (let dy = -2; dy <= 2; dy++)
        for (let dx = -2; dx <= 2; dx++) mark(centres[j] + dx, centres[i] + dy);
    }
  for (let i = 0; i <= 5; i++) mark(8, i);
  mark(8, 7);
  mark(8, 8);
  mark(7, 8);
  for (let i = 9; i < 15; i++) mark(14 - i, 8);
  for (let i = 0; i < 8; i++) mark(size - 1 - i, 8);
  for (let i = 8; i < 15; i++) mark(8, size - 15 + i);
  mark(8, size - 8);
  if (version >= 7)
    for (let i = 0; i < 18; i++) {
      const a = size - 11 + (i % 3);
      const b = Math.floor(i / 3);
      mark(a, b);
      mark(b, a);
    }
  return fn;
}
const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
/** BCH(15,5) del formato por división de polinomios (independiente). */
function formatByDivision(data: number) {
  let value = data << 10;
  for (let i = 14; i >= 10; i--)
    if (value & (1 << i)) value ^= 0x537 << (i - 10);
  return ((data << 10) | value) ^ 0x5412;
}
/** GF(256) con el polinomio 0x11d, multiplicación campesina (independiente). */
const gmul = (a: number, b: number) => {
  let result = 0;
  let x = a;
  let y = b;
  while (y > 0) {
    if (y & 1) result ^= x;
    const high = x & 0x80;
    x = (x << 1) & 0xff;
    if (high) x ^= 0x1d;
    y >>= 1;
  }
  return result;
};
const gpow = (exponent: number) => {
  let result = 1;
  for (let i = 0; i < exponent; i++) result = gmul(result, 2);
  return result;
};
const bitsOf = (words: readonly number[]) =>
  words.flatMap((word) =>
    [7, 6, 5, 4, 3, 2, 1, 0].map((i) => (word >>> i) & 1),
  );

/** Lee el código como lo haría un teléfono: formato, máscara, datos y texto. */
function read(code: QrCode) {
  const { size } = code;
  const version = (size - 17) / 4;
  const fn = functionMap(version);
  const first = (() => {
    const bits = new Array<number>(15).fill(0);
    for (let i = 0; i <= 5; i++) bits[i] = code.dark[i][8] ? 1 : 0;
    bits[6] = code.dark[7][8] ? 1 : 0;
    bits[7] = code.dark[8][8] ? 1 : 0;
    bits[8] = code.dark[8][7] ? 1 : 0;
    for (let i = 9; i < 15; i++) bits[i] = code.dark[8][14 - i] ? 1 : 0;
    return bits.reduce((acc, b, i) => acc | (b << i), 0);
  })();
  const second = (() => {
    const bits = new Array<number>(15).fill(0);
    for (let i = 0; i < 8; i++) bits[i] = code.dark[8][size - 1 - i] ? 1 : 0;
    for (let i = 8; i < 15; i++) bits[i] = code.dark[size - 15 + i][8] ? 1 : 0;
    return bits.reduce((acc, b, i) => acc | (b << i), 0);
  })();
  const info = (first ^ 0x5412) >>> 10;
  const mask = info & 7;
  // Unmascarar y recorrer en zigzag: dos columnas a la vez, de abajo arriba.
  const order: [number, number][] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const upward = ((right + 1) & 2) === 0;
    for (let vert = 0; vert < size; vert++)
      for (let step = 0; step < 2; step++) {
        const x = right - step;
        const y = upward ? size - 1 - vert : vert;
        if (!fn[y][x]) order.push([x, y]);
      }
  }
  const bits = order.map(([x, y]) =>
    fn[y][x] ? 0 : (code.dark[y][x] ? 1 : 0) ^ (MASKS[mask](x, y) ? 1 : 0),
  );
  const words: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8)
    words.push(bits.slice(i, i + 8).reduce((acc, b) => (acc << 1) | b, 0));
  const spec = SPECS[version - 1];
  const longest = Math.max(...spec.blocks);
  const data = spec.blocks.map(() => [] as number[]);
  let at = 0;
  for (let i = 0; i < longest; i++)
    for (let b = 0; b < spec.blocks.length; b++)
      if (i < spec.blocks[b]) data[b].push(words[at++]);
  const ecc = spec.blocks.map(() => [] as number[]);
  for (let i = 0; i < spec.ecc; i++)
    for (let b = 0; b < spec.blocks.length; b++) ecc[b].push(words[at++]);
  const syndromes = spec.blocks.map((_, b) => {
    const block = [...data[b], ...ecc[b]];
    return Array.from({ length: spec.ecc }, (_, exponent) => {
      let sum = 0;
      const alpha = gpow(exponent);
      for (const word of block) sum = gmul(sum, alpha) ^ word;
      return sum;
    });
  });
  const payload = bitsOf(data.flat());
  const mode = payload.slice(0, 4).reduce((acc, b) => (acc << 1) | b, 0);
  const count = payload.slice(4, 12).reduce((acc, b) => (acc << 1) | b, 0);
  const bytes = Array.from({ length: count }, (_, i) =>
    payload.slice(12 + i * 8, 20 + i * 8).reduce((acc, b) => (acc << 1) | b, 0),
  );
  return {
    first,
    second,
    version,
    mask,
    info,
    remainder: order.length - words.length * 8,
    syndromes,
    mode,
    count,
    text: new TextDecoder().decode(Uint8Array.from(bytes)),
  };
}

describe("el código se lee de vuelta", () => {
  it.each(urls)("devuelve el mismo enlace: %s", (url) => {
    const code = qrCode(url);
    const readBack = read(code);
    expect(readBack.text).toBe(url);
    expect(readBack.mode).toBe(0b0100);
    expect(readBack.count).toBe(url.length);
  });

  it("las dos copias del formato son iguales y el nivel es M", () => {
    const code = qrCode(urls[1]);
    const readBack = read(code);
    expect(readBack.first).toBe(readBack.second);
    expect(readBack.info >>> 3).toBe(0); // M = 00
    expect(readBack.mask).toBe(code.mask);
  });

  it("no quedan bits sin lugar: solo los de sobra de la versión", () => {
    for (const url of urls) {
      const readBack = read(qrCode(url));
      const expected = [0, 7, 7, 7, 7, 7, 0, 0, 0][readBack.version - 1];
      expect(readBack.remainder).toBe(expected);
    }
  });

  it("los bloques de corrección de errores son codewords válidos", () => {
    for (const url of urls)
      for (const block of read(qrCode(url)).syndromes)
        expect(block).toEqual(new Array(block.length).fill(0));
  });

  it("el enlace real entra en la versión 7 u 8, no en la 9 como máximo", () => {
    for (const url of urls) expect(qrCode(url).version).toBeLessThanOrEqual(8);
  });
});

describe("el formato y la versión", () => {
  it("el BCH del formato coincide con la división de polinomios", () => {
    for (let mask = 0; mask < 8; mask++)
      expect(formatBits(mask)).toBe(formatByDivision(mask));
  });

  // Solo las versiones 7 en adelante escriben su número. Los valores son los de
  // la tabla de la norma, no los de la fórmula del codificador.
  it.each([
    [7, 110, 0x07c94],
    [8, 140, 0x085bc],
    [9, 170, 0x09a99],
  ])(
    "la versión %i lleva su BCH en las dos copias",
    (version, length, standard) => {
      const code = qrCode("b".repeat(length));
      expect(read(code).version).toBe(version);
      expect(versionBits(version)).toBe(standard);
      for (let i = 0; i < 18; i++) {
        const a = code.size - 11 + (i % 3);
        const b = Math.floor(i / 3);
        const bit = ((standard >>> i) & 1) === 1;
        expect(code.dark[b][a]).toBe(bit);
        expect(code.dark[a][b]).toBe(bit);
      }
    },
  );
});

describe("los patrones obligatorios", () => {
  const code = qrCode(urls[1]);
  it("mide 4 por versión más 17", () => {
    expect(code.size).toBe(code.version * 4 + 17);
  });
  it("tiene los tres cuadros de posición y la línea de tiempo", () => {
    for (const [cx, cy] of [
      [3, 3],
      [code.size - 4, 3],
      [3, code.size - 4],
    ]) {
      expect(code.dark[cy - 3][cx - 3]).toBe(true);
      expect(code.dark[cy - 2][cx - 2]).toBe(false);
      expect(code.dark[cy][cx]).toBe(true);
      expect(code.dark[cy + 2][cx + 2]).toBe(false);
      expect(code.dark[cy + 3][cx + 3]).toBe(true);
    }
    for (let i = 8; i < code.size - 8; i++)
      expect(code.dark[6][i]).toBe(i % 2 === 0);
  });
  it("deja el módulo oscuro encendido", () => {
    expect(code.dark[code.size - 8][8]).toBe(true);
  });
});

describe("el SVG", () => {
  it("dibuja un camino por tramo encendido, sin colores literales", () => {
    const { size, path } = qrSvgFor(urls[1]);
    expect(size).toBe(qrCode(urls[1]).size);
    expect(path.startsWith("M")).toBe(true);
    expect(path).toMatch(/^[MmhHvVz0-9\s-]+$/);
    expect(path).not.toMatch(/#[0-9a-f]{3,8}|rgb|hsl/i);
    // Ni un color en el archivo: el SVG usa currentColor (regla de tokens).
    const source = readFileSync("src/lib/qr-code.ts", "utf8");
    expect(source).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });
  it("un texto demasiado largo avisa en vez de dibujar un código ilegible", () => {
    expect(() => qrCode("x".repeat(QR_MAX_BYTES + 1))).toThrow(
      /demasiado largo/,
    );
    expect(() => qrCode("")).toThrow(/necesita un texto/);
    expect(qrCode("x".repeat(QR_MAX_BYTES)).version).toBe(9);
  });
});
