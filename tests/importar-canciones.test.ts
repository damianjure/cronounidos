import { describe, expect, it } from "vitest";
import {
  parseCsv,
  cleanLyrics,
  numberRepeats,
  normalize,
  toSql,
  // @ts-expect-error plain .mjs script helpers
} from "../scripts/lib/importar-canciones.mjs";

describe("importar canciones", () => {
  it("parses quoted CSV cells with commas, quotes and a BOM", () => {
    const rows = parseCsv('\uFEFF"A","B"\r\n"x, y","di ""hola"""\r\n');
    expect(rows).toEqual([{ A: "x, y", B: 'di "hola"' }]);
  });

  it("keeps one blank line between slides and LF endings", () => {
    expect(cleanLyrics("uno  \r\ndos\r\n\r\n\r\n\r\ntres\r\n")).toBe(
      "uno\ndos\n\ntres",
    );
  });

  it("numbers repeated title+author as (2), (3) and leaves the first untouched", () => {
    const s = [
      { title: "Espíritu Santo", artist: null },
      { title: "Espiritu Santo", artist: null },
      { title: "Espíritu Santo", artist: null },
      { title: "Otra", artist: null },
      { title: "Hosanna", artist: "A" },
      { title: "Hosanna", artist: "B" },
    ];
    expect(numberRepeats(s).map((x: { title: string }) => x.title)).toEqual([
      "Espíritu Santo",
      "Espiritu Santo (2)",
      "Espíritu Santo (3)",
      "Otra",
      "Hosanna",
      "Hosanna",
    ]);
  });

  it("normalizes accents and punctuation like the database", () => {
    expect(normalize("¿Quién Podrá?")).toBe("quien podra");
  });

  it("builds an idempotent, music-tagged SQL that survives dollar signs in lyrics", () => {
    const org = "00000000-0000-0000-0000-000000000001";
    const sql = toSql([{ title: "A", artist: null, lyrics: "x $s$ y" }], org);
    expect(sql).toContain("'music'");
    expect(sql).toContain("where not exists");
    expect(sql).toContain("$sx$x $s$ y$sx$");
    expect(sql.startsWith("begin;")).toBe(true);
  });
});
