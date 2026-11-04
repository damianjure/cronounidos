import type { ProgramDocument } from "./model";
// Minimal PDF 1.4 writer for the program document: text in the standard
// Helvetica fonts (WinAnsi, which covers Spanish), rules and an optional JPEG
// logo. Small on purpose so the app needs no PDF dependency.
export type PdfLogo = { jpeg: Uint8Array; width: number; height: number };

const PAGE = { width: 595.28, height: 841.89, margin: 48 };
const BLUE = "0.106 0.310 0.537";
const INK = "0.12 0.12 0.12";
const MUTED = "0.38 0.38 0.38";
const RULE = "0.82 0.82 0.82";

// Helvetica advance widths (1/1000 em) for ASCII 32–126, from the standard AFM.
const WIDTHS = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278,
  278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584,
  584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556,
  833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
  278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222,
  500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500,
  500, 334, 260, 334, 584,
];
function charWidth(char: string) {
  const base = char.normalize("NFD")[0] ?? char;
  const code = base.charCodeAt(0);
  return code >= 32 && code <= 126 ? WIDTHS[code - 32] : 556;
}
// Bold glyphs are a little wider; overestimating only wraps a bit earlier.
export function textWidth(text: string, size: number, bold = false) {
  let total = 0;
  for (const char of text) total += charWidth(char);
  return (total * size * (bold ? 1.08 : 1)) / 1000;
}
export function wrap(
  text: string,
  size: number,
  maxWidth: number,
  bold = false,
) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (textWidth(next, size, bold) <= maxWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    // A word longer than the column (a long link) is split by characters.
    let rest = word;
    while (textWidth(rest, size, bold) > maxWidth) {
      let cut = rest.length - 1;
      while (cut > 1 && textWidth(rest.slice(0, cut), size, bold) > maxWidth)
        cut--;
      lines.push(rest.slice(0, cut));
      rest = rest.slice(cut);
    }
    line = rest;
  }
  if (line) lines.push(line);
  return lines.length ? lines : [""];
}

// WinAnsi bytes for the characters Latin-1 does not place at the same code.
const WIN_ANSI: Record<string, number> = {
  "€": 0x80,
  "…": 0x85,
  "‘": 0x91,
  "’": 0x92,
  "“": 0x93,
  "”": 0x94,
  "•": 0x95,
  "–": 0x96,
  "—": 0x97,
};
// PDF literal string, ASCII only: everything outside printable ASCII becomes
// an octal escape, so byte offsets equal string lengths.
export function pdfString(text: string) {
  let out = "(";
  for (const char of text) {
    const code = char.charCodeAt(0);
    const byte =
      WIN_ANSI[char] ??
      (code < 0x80 || (code >= 0xa0 && code <= 0xff) ? code : 0x3f);
    if (char === "(" || char === ")" || char === "\\") out += `\\${char}`;
    else if (byte < 0x20 || byte > 0x7e)
      out += `\\${byte.toString(8).padStart(3, "0")}`;
    else out += String.fromCharCode(byte);
  }
  return `${out})`;
}
const n = (value: number) => value.toFixed(2);
function text(
  x: number,
  y: number,
  size: number,
  value: string,
  bold = false,
  color = INK,
) {
  return `BT /${bold ? "F2" : "F1"} ${size} Tf ${color} rg ${n(x)} ${n(y)} Td ${pdfString(value)} Tj ET`;
}
function rule(x1: number, x2: number, y: number, color = RULE, width = 0.5) {
  return `${color} RG ${width} w ${n(x1)} ${n(y)} m ${n(x2)} ${n(y)} l S`;
}

export function programPdf(doc: ProgramDocument, logo?: PdfLogo): Uint8Array {
  const { width, height, margin } = PAGE;
  const left = margin;
  const right = width - margin;
  const footerText = doc.footer.length
    ? wrap(doc.footer.join(" · "), 8, right - left - 80)
    : [];
  const bottom = margin + 14 + footerText.length * 11;
  const pages: string[][] = [[]];
  let y = height - margin;
  const ops = () => pages[pages.length - 1];
  const ensure = (needed: number) => {
    if (y - needed >= bottom) return;
    pages.push([]);
    y = height - margin;
  };

  if (doc.logo && logo) {
    const h = 40;
    const w = (logo.width / logo.height) * h;
    ops().push(`q ${n(w)} 0 0 ${h} ${n(left)} ${n(y - h)} cm /Im1 Do Q`);
    y -= h + 12;
  }
  if (doc.overline) {
    ops().push(text(left, y - 10, 10, doc.overline, false, MUTED));
    y -= 16;
  }
  for (const line of wrap(doc.title, 18, right - left, true)) {
    ops().push(text(left, y - 18, 18, line, true, BLUE));
    y -= 23;
  }
  if (doc.meta.length)
    for (const line of wrap(doc.meta.join(" · "), 10, right - left)) {
      ops().push(text(left, y - 11, 10, line, false, MUTED));
      y -= 14;
    }
  y -= 6;
  ops().push(rule(left, right, y, BLUE, 1));
  y -= 10;

  const numberWidth = doc.rows.some((r) => r.number) ? 22 : 0;
  const timeWidth = doc.rows.some((r) => r.time) ? 74 : 0;
  const durationWidth = doc.rows.some((r) => r.duration) ? 64 : 0;
  const nameX = left + numberWidth + timeWidth;
  const nameWidth = right - durationWidth - nameX;
  for (const row of doc.rows) {
    const nameLines = wrap(row.name, 11, nameWidth - 6, true);
    const detailLines = row.details.flatMap((d) => wrap(d, 9.5, nameWidth - 6));
    const rowHeight = 8 + nameLines.length * 14 + detailLines.length * 12 + 6;
    ensure(rowHeight);
    let rowY = y - 8 - 11;
    if (row.number) ops().push(text(left, rowY, 11, row.number, false, MUTED));
    if (row.time) ops().push(text(left + numberWidth, rowY, 10, row.time));
    if (row.duration)
      ops().push(
        text(
          right - textWidth(row.duration, 10),
          rowY,
          10,
          row.duration,
          false,
          MUTED,
        ),
      );
    for (const line of nameLines) {
      ops().push(text(nameX, rowY, 11, line, true));
      rowY -= 14;
    }
    for (const line of detailLines) {
      ops().push(text(nameX, rowY + 2, 9.5, line, false, MUTED));
      rowY -= 12;
    }
    y -= rowHeight;
    ops().push(rule(left, right, y));
  }

  pages.forEach((page, index) => {
    let fy = margin + (footerText.length - 1) * 11;
    for (const line of footerText) {
      page.push(text(left, fy, 8, line, false, MUTED));
      fy -= 11;
    }
    const label = `Página ${index + 1} de ${pages.length}`;
    page.push(
      text(right - textWidth(label, 8), margin, 8, label, false, MUTED),
    );
  });

  // Objects: 1 catalog, 2 pages, 3–4 fonts, 5 logo (optional), then page/content pairs.
  const encoder = new TextEncoder();
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let length = 0;
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === "string" ? encoder.encode(part) : part;
    chunks.push(bytes);
    length += bytes.length;
  };
  const object = (id: number, body: string, stream?: Uint8Array) => {
    offsets[id] = length;
    push(`${id} 0 obj\n${body}\n`);
    if (stream) {
      push("stream\n");
      push(stream);
      push("\nendstream\n");
    }
    push("endobj\n");
  };
  const image = doc.logo && logo ? 5 : 0;
  const firstPage = image ? 6 : 5;
  const kids = pages.map((_, i) => `${firstPage + i * 2} 0 R`).join(" ");
  push("%PDF-1.4\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  object(2, `<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`);
  object(
    3,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
  );
  object(
    4,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
  );
  if (image && logo)
    object(
      5,
      `<< /Type /XObject /Subtype /Image /Width ${logo.width} /Height ${logo.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${logo.jpeg.length} >>`,
      logo.jpeg,
    );
  const resources = `<< /Font << /F1 3 0 R /F2 4 0 R >>${image ? " /XObject << /Im1 5 0 R >>" : ""} >>`;
  pages.forEach((page, i) => {
    const id = firstPage + i * 2;
    const content = encoder.encode(page.join("\n"));
    object(
      id,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources ${resources} /Contents ${id + 1} 0 R >>`,
    );
    object(id + 1, `<< /Length ${content.length} >>`, content);
  });
  const size = firstPage + pages.length * 2;
  const xref = length;
  push(`xref\n0 ${size}\n0000000000 65535 f \n`);
  for (let id = 1; id < size; id++)
    push(`${String(offsets[id]).padStart(10, "0")} 00000 n \n`);
  push(`trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);

  const out = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return out;
}
