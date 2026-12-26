import { describe, expect, it } from "vitest";
import {
  SONG_KEYS,
  chartSections,
  isSongKey,
  parseChord,
  semitonesBetween,
  transposeChart,
  transposeChord,
} from "../src/lib/chords";

// 7.4 · «Acordes por canción con transponer» (DECISIONS 25/11/2026): los
// acordes se guardan una vez en la canción con acordes entre corchetes dentro de
// la letra y separados por secciones; cada reunión elige solo el tono. Todo lo
// de acá es puro: no toca la base ni la pantalla.

describe("los tonos que elige la reunión", () => {
  it("son los mismos que ya ofrecía el repertorio, sin agregar ni quitar", () => {
    expect(SONG_KEYS).toEqual([
      "C",
      "Cm",
      "C#",
      "C#m",
      "Db",
      "Dbm",
      "D",
      "Dm",
      "Eb",
      "Ebm",
      "E",
      "Em",
      "F",
      "Fm",
      "F#",
      "F#m",
      "G",
      "Gm",
      "Ab",
      "Abm",
      "A",
      "Am",
      "Bb",
      "Bbm",
      "B",
      "Bm",
    ]);
  });

  it("rechaza cualquier otra cosa, incluso con espacios o minúsculas", () => {
    for (const key of SONG_KEYS) expect(isSongKey(key)).toBe(true);
    for (const key of ["", " ", "H", "c", "Cmaj", "C m", "C#m7", null, 1])
      expect(isSongKey(key)).toBe(false);
  });

  it("cuenta los semitonos en las dos direcciones, siempre entre 0 y 11", () => {
    expect(semitonesBetween("C", "C")).toBe(0);
    expect(semitonesBetween("C", "D")).toBe(2);
    expect(semitonesBetween("D", "C")).toBe(10);
    expect(semitonesBetween("C", "B")).toBe(11);
    expect(semitonesBetween("Am", "Cm")).toBe(3);
    expect(semitonesBetween("Eb", "C#")).toBe(10);
    expect(semitonesBetween("C", "Cm")).toBe(0);
    expect(semitonesBetween("C", "nada")).toBeNull();
  });
});

describe("un acorde", () => {
  it("se lee con su fundamental, su cifrado y su bajo", () => {
    expect(parseChord("C")).toEqual({ root: "C", suffix: "", bass: null });
    expect(parseChord("Bm7b5")).toEqual({
      root: "B",
      suffix: "m7b5",
      bass: null,
    });
    expect(parseChord("D/F#")).toEqual({ root: "D", suffix: "", bass: "F#" });
    expect(parseChord("F#m7/E")).toEqual({
      root: "F#",
      suffix: "m7",
      bass: "E",
    });
    expect(parseChord("Bbmaj7")).toEqual({
      root: "Bb",
      suffix: "maj7",
      bass: null,
    });
  });

  it("no acepta texto que no es un acorde (se falla cerrado)", () => {
    for (const token of [
      "",
      " ",
      "H",
      "Intro",
      "Coro",
      "C x",
      "C#7/",
      "7",
      "C##7",
      "Cm7 m",
      "N.C.",
      "♭",
    ])
      expect(parseChord(token)).toBeNull();
  });

  it("transporta solo la fundamental y el bajo, y conserva el cifrado", () => {
    expect(transposeChord("C", 2, "sharp")).toBe("D");
    expect(transposeChord("Am7", 3, "sharp")).toBe("Cm7");
    expect(transposeChord("D/F#", 2, "sharp")).toBe("E/G#");
    expect(transposeChord("Bm7b5", 1, "sharp")).toBe("Cm7b5");
    expect(transposeChord("Gsus4", 0, "sharp")).toBe("Gsus4");
  });

  it("acepta sostenidos y bemoles y escribe enarmónicos con un solo criterio", () => {
    // Mismo semitono, dos nombres de entrada: la salida depende del tono destino.
    expect(transposeChord("C#", 0, "sharp")).toBe("C#");
    expect(transposeChord("Db", 0, "flat")).toBe("Db");
    expect(transposeChord("Db", 0, "sharp")).toBe("C#");
    expect(transposeChord("C#", 0, "flat")).toBe("Db");
    expect(transposeChord("F#", 0, "flat")).toBe("Gb");
    expect(transposeChord("Bb", 0, "sharp")).toBe("A#");
    expect(transposeChord("Eb", 0, "sharp")).toBe("D#");
  });

  it("da la vuelta cuando se pasa de la octava", () => {
    expect(transposeChord("A", 3, "sharp")).toBe("C");
    expect(transposeChord("C", 13, "sharp")).toBe("C#");
    expect(transposeChord("C", -1, "sharp")).toBe("B");
    expect(transposeChord("C", 25, "sharp")).toBe("C#");
    expect(transposeChord("C", -13, "sharp")).toBe("B");
    expect(transposeChord("C", 12, "sharp")).toBe("C");
  });

  it("devuelve null en vez de inventar cuando el acorde no existe", () => {
    expect(transposeChord("Intro", 2, "sharp")).toBeNull();
    expect(transposeChord("", 2, "sharp")).toBeNull();
  });
});

describe("transportar el cifrado de una canción", () => {
  const chart = [
    "# Intro",
    "[C] [G] [Am] [F]",
    "",
    "# Verso 1",
    "[C]Cuán grande es [G]Él",
    "[Am]Mi corazón [F]alaba",
    "",
    "# Coro",
    "[F]Canta conmigo",
  ].join("\n");

  it("mueve los acordes de los corchetes y deja la letra quieta", () => {
    const result = transposeChart(chart, "C", "D");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.steps).toBe(2);
    expect(result.chart).toBe(
      [
        "# Intro",
        "[D] [A] [Bm] [G]",
        "",
        "# Verso 1",
        "[D]Cuán grande es [A]Él",
        "[Bm]Mi corazón [G]alaba",
        "",
        "# Coro",
        "[G]Canta conmigo",
      ].join("\n"),
    );
  });

  it("conserva las secciones tal como las escribió Música", () => {
    const result = transposeChart(chart, "C", "Bb");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(chartSections(result.chart).map((s) => s.title)).toEqual([
      "Intro",
      "Verso 1",
      "Coro",
    ]);
    expect(result.chart.split("\n")[0]).toBe("# Intro");
  });

  it("escribe en bemol cuando el tono destino es bemol", () => {
    const result = transposeChart("[C] [A] [F#]", "C", "Bb");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Bb, G y E (F# sube 10 semitonos desde C: F#+10 = E).
    expect(result.chart).toBe("[Bb] [G] [E]");
  });

  it("escribe en sostenido cuando el tono destino es sostenido", () => {
    const result = transposeChart("[C] [F] [Eb]", "C", "F#");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.chart).toBe("[F#] [B] [A]");
  });

  it("no cambia nada si el tono elegido es el mismo", () => {
    const result = transposeChart(chart, "C", "C");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.steps).toBe(0);
    expect(result.chart).toBe(chart);
  });

  it("no transporta si falta el tono de la canción o el de la reunión", () => {
    for (const [from, to] of [
      [null, "D"],
      ["C", null],
      [undefined, undefined],
      ["", ""],
    ] as const) {
      const result = transposeChart("[C]Hola", from, to);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.steps).toBe(0);
      expect(result.chart).toBe("[C]Hola");
    }
  });

  it("deja pasar la letra sin corchetes sin tocarla", () => {
    const result = transposeChart("Cuán grande es Él\nG D Em C", "C", "D");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    // Los acordes van entre corchetes: sin ellos la línea es letra.
    expect(result.chart).toBe("Cuán grande es Él\nG D Em C");
  });

  it("falla cerrado con un acorde que no reconoce, sin devolver texto a medias", () => {
    const result = transposeChart("# Verso\n[C]Hola [H]mundo", "C", "D");
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("invalid-chord");
    expect(result.token).toBe("H");
    expect(result.line).toBe(2);
    expect(result.chart).toBeNull();
  });

  it("falla cerrado con corchetes sin cerrar o vacíos", () => {
    for (const broken of ["[C Hola", "Hola ]", "[]Hola", "[C]Hola ]"]) {
      const result = transposeChart(broken, "C", "D");
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.reason).toBe("brackets");
      expect(result.chart).toBeNull();
    }
  });

  it("falla cerrado con un tono que no existe", () => {
    for (const [from, to] of [
      ["H", "D"],
      ["C", "Dmaj"],
      ["C", "c"],
    ] as const) {
      const result = transposeChart("[C]Hola", from, to);
      expect(result.ok).toBe(false);
      if (result.ok) continue;
      expect(result.reason).toBe("invalid-key");
    }
  });
});

describe("las secciones del cifrado", () => {
  it("se leen con su nombre y sus líneas, sin perder el texto previo", () => {
    expect(
      chartSections(
        ["[C]arranca", "", "# Intro", "[C] [G]", "# Coro", "[F]Canta"].join(
          "\n",
        ),
      ),
    ).toEqual([
      { title: null, lines: ["[C]arranca"] },
      { title: "Intro", lines: ["[C] [G]"] },
      { title: "Coro", lines: ["[F]Canta"] },
    ]);
  });

  it("un cifrado vacío no dibuja secciones", () => {
    expect(chartSections("")).toEqual([]);
    expect(chartSections("   \n\n")).toEqual([]);
  });
});

// A form sends its textarea with `\r\n`, and songs are already saved that way.
describe.each([
  ["\r\n", "\\r\\n"],
  ["\r", "\\r"],
])("a chart saved with %j line breaks", (eol) => {
  const saved = ["# Intro", "[C] [G]", "", "# Verso 1", "[Am]Él"].join(eol);
  const sections = [
    { title: "Intro", lines: ["[C] [G]"] },
    { title: "Verso 1", lines: ["[Am]Él"] },
  ];
  it("splits into sections without the #", () => {
    expect(chartSections(saved)).toEqual(sections);
  });
  it("is transposed section by section, titles untouched", () => {
    const moved = transposeChart(saved, "C", "D");
    expect(moved.ok && chartSections(moved.chart)).toEqual([
      { title: "Intro", lines: ["[D] [A]"] },
      { title: "Verso 1", lines: ["[Bm]Él"] },
    ]);
  });
  it("numbers the line of a bad chord as it is written", () => {
    expect(
      transposeChart(["# Intro", "[C]", "[H]"].join(eol), "C", "D"),
    ).toMatchObject({ ok: false, reason: "invalid-chord", line: 3 });
  });
});
