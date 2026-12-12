// 08/12/2026 (owner: «Sí, sacalo»): «Agregar actividad» appeared once in the
// desktop editor. 12/12/2026 (owner): the three big buttons and the separate
// «Bloque predefinido…» menu give way to one «Agregar» (the sheet) and the
// quick field at the end of the list; this still holds that there is no second
// outline add button below the list.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const editor = readFileSync("src/components/editor/meeting-editor.tsx", "utf8");
const css = readFileSync("src/app/globals.css", "utf8");

describe("editor: one way in, no leftovers", () => {
  it("has no outline add button below the list", () => {
    expect(editor).not.toContain("editor-add-block");
    expect(css).not.toContain("editor-add-block");
  });

  it("keeps a single primary «Agregar» in the desktop header, opening the sheet", () => {
    const row = editor.indexOf(
      'className="editor-add-actions desktop-editor-control"',
    );
    expect(row).toBeGreaterThan(-1);
    const header = editor.slice(row, row + 420);
    expect(header).toContain("openSheet(null)");
    expect(header).not.toContain("variant=");
  });

  it("ends the list with the quick field on every width", () => {
    expect(editor).toContain('<div className="editor-add">');
    expect(editor).toContain("<QuickAdd");
    expect(editor).not.toContain("mobile-editor-add");
  });

  it("no longer renders the three big buttons or the predefined menu", () => {
    expect(editor).not.toContain("<AddActions");
    expect(editor).not.toContain("<PredefinedBlockMenu");
    expect(existsSync("src/components/editor/add-actions.tsx")).toBe(false);
  });
});
