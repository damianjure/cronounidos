import { describe, expect, it } from "vitest";
import type { ProgramDocument } from "@/lib/share-program/model";
import { pdfString, programPdf, wrap } from "@/lib/share-program/pdf";

const doc: ProgramDocument = {
  kind: "team",
  logo: false,
  overline: "Iglesia Ficticia",
  title: "Domingo (8/11)",
  meta: ["Reunión general", "8 de noviembre de 2029"],
  rows: [
    {
      time: "10:00–10:30",
      name: "Alabanza",
      duration: "30 min",
      details: ["Beto Prueba · Voz"],
    },
  ],
  footer: ["Generado el 08/11/2029 09:05", "Uso interno"],
  fileName: "programa-equipo-2029-11-08.pdf",
};
const ascii = (bytes: Uint8Array) => new TextDecoder("latin1").decode(bytes);

describe("program PDF writer", () => {
  it("writes a PDF whose cross-reference offsets point at each object", () => {
    const out = ascii(programPdf(doc));
    expect(out.startsWith("%PDF-1.4\n")).toBe(true);
    expect(out.trimEnd().endsWith("%%EOF")).toBe(true);
    const xref = Number(out.match(/startxref\n(\d+)/)?.[1]);
    expect(out.slice(xref, xref + 4)).toBe("xref");
    const entries = [...out.slice(xref).matchAll(/(\d{10}) 00000 n/g)];
    expect(entries).toHaveLength(6);
    entries.forEach(([, offset], index) =>
      expect(out.slice(Number(offset)).startsWith(`${index + 1} 0 obj`)).toBe(
        true,
      ),
    );
  });
  it("draws the document text, Spanish characters and the internal mark", () => {
    const out = ascii(programPdf(doc));
    expect(out).toContain("(Domingo \\(8/11\\)) Tj");
    expect(out).toContain(
      "(Reuni\\363n general \\267 8 de noviembre de 2029) Tj",
    );
    expect(out).toContain("(10:00\\22610:30) Tj");
    expect(out).toContain("Uso interno");
    expect(out).toContain("(P\\341gina 1 de 1) Tj");
    expect(out).toContain("/Encoding /WinAnsiEncoding");
  });
  it("breaks long programs into pages and repeats the footer on each", () => {
    const long = {
      ...doc,
      rows: Array.from({ length: 60 }, (_, i) => ({
        ...doc.rows[0],
        name: `Bloque ${i + 1}`,
      })),
    };
    const out = ascii(programPdf(long));
    const pages = Number(out.match(/\/Count (\d+)/)?.[1]);
    expect(pages).toBeGreaterThan(1);
    expect(out.match(/Uso interno/g)).toHaveLength(pages);
    expect(out).toContain(`(P\\341gina ${pages} de ${pages}) Tj`);
  });
  it("embeds the logo only when the document asks for it", () => {
    const logo = {
      jpeg: new Uint8Array([0xff, 0xd8, 0xff, 0xd9]),
      width: 2,
      height: 2,
    };
    expect(ascii(programPdf(doc, logo))).not.toContain("/DCTDecode");
    const out = ascii(programPdf({ ...doc, logo: true }, logo));
    expect(out).toContain("/Filter /DCTDecode /Length 4");
    expect(out).toContain("/Im1 Do");
  });
  it("escapes delimiters and replaces characters WinAnsi cannot encode", () => {
    expect(pdfString("a\\b(c)")).toBe("(a\\\\b\\(c\\))");
    expect(pdfString("«ñ» 🙂")).toBe("(\\253\\361\\273 ?)");
  });
  it("wraps by measured width and splits words longer than the column", () => {
    expect(wrap("uno dos tres", 10, 40)).toEqual(["uno dos", "tres"]);
    expect(wrap("x".repeat(30), 10, 50).every((l) => l.length < 30)).toBe(true);
  });
});
