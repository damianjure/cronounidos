import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const editor = readFileSync("src/components/editor/meeting-editor.tsx", "utf8");
const sheet = readFileSync("src/components/editor/add-sheet.tsx", "utf8");
const quick = readFileSync("src/components/editor/quick-add.tsx", "utf8");
const row = readFileSync("src/components/editor/sortable-block.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

describe("editor › agregar (12/12/2026)", () => {
  it("the «+» between two rows opens the same sheet, at that position", () => {
    expect(editor).toContain("onClick={() => openSheet(index + 1)}");
    expect(editor).toContain("aria-label={`Agregar después de ${b.name}`}");
  });

  it("«Más» of the quick field opens the sheet at the end", () => {
    expect(editor).toContain("onMore={() => openSheet(null)}");
  });

  it("the quick field adds at the end without opening the detail", () => {
    const start = editor.indexOf("const addQuick = (");
    const body = editor.slice(start, start + 520);
    expect(body).toContain("insertBlockAt");
    expect(body).toContain("durationSeconds: 300");
    expect(body).not.toContain("selectBlock");
    expect(body).not.toContain("addBlock(");
  });

  it("the quick field keeps focus for the next name and announces the add", () => {
    expect(quick).toContain("input.current?.focus()");
    expect(quick).toContain('role="status"');
    expect(quick).toContain("Escribí una actividad y Enter");
  });

  it("the sheet offers Parte and Paralela only with an activity above", () => {
    expect(sheet).toMatch(/\{parent && \(\s*<section aria-label=\{`Dentro de/);
    expect(sheet).toContain('"Parte"');
    expect(sheet).toContain('"Paralela"');
    expect(editor).toContain("sheetAbove && !isHeaderBlock(sheetAbove)");
  });

  it("the sheet lists predefined blocks and templates, plus free time and header", () => {
    expect(sheet).toContain("PREDEFINED_BLOCKS");
    expect(sheet).toContain("templates.map");
    expect(sheet).toContain('"Tiempo libre"');
    expect(sheet).toContain('"Encabezado"');
  });

  it("a part added from outside opens the row's parts and splits a plain activity first", () => {
    expect(editor).toContain("withPartsDuration(splitIntoParts(b))");
    expect(editor).toContain("setPartsToken(");
    expect(row).toContain("partsOpenToken");
    expect(row).toContain("open={partsOpen}");
  });

  it("every control of the new flow is a 44px target", () => {
    expect(css).toMatch(/\.quick-chip \{[^}]*min-height:\s*44px/);
    expect(css).toMatch(/\.quick-add-field input \{[^}]*min-height:\s*44px/);
    expect(css).toMatch(/\.add-sheet-option \{[^}]*min-height:\s*44px/);
  });
});
