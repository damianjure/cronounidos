// 08/12/2026 (owner: «Sí, sacalo»): «Agregar actividad» appears once in the
// desktop editor (top of «Actividades»); mobile keeps its own add control.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const editor = readFileSync("src/components/editor/meeting-editor.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

describe("desktop editor: one «Agregar actividad»", () => {
  it("has no outline add button below the list", () => {
    expect(editor).not.toContain("editor-add-block");
    expect(css).not.toContain("editor-add-block");
  });

  it("keeps the primary one in the desktop add-actions row", () => {
    const row = editor.indexOf(
      'className="editor-add-actions desktop-editor-control"',
    );
    expect(row).toBeGreaterThan(-1);
    expect(editor.slice(row, row + 400)).toContain("primary");
  });

  it("keeps the mobile add control", () => {
    expect(editor).toContain('className="editor-add mobile-editor-add"');
  });
});
