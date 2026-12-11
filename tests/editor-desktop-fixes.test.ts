import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
const desktop = css.slice(css.indexOf("/* Desktop editor 08/12/2026"));
const editor = readFileSync("src/components/editor/meeting-editor.tsx", "utf8");
const shell = String.raw`\.shell:not\(\[data-preview="mobile"\]\) `;
const rule = (selector: string, declaration: string) =>
  expect(desktop).toMatch(
    new RegExp(`${shell}${selector} \\{[^}]*${declaration}`),
  );

it("the desktop heading says the meeting status once", () => {
  expect(editor).not.toContain("editor-draft-badge");
  expect(css).not.toContain(".editor-draft-badge");
  // Only the rehearsal mode keeps the toolbar text: it has no heading status.
  expect(editor.match(/className="editor-save-state"/g)).toHaveLength(1);
  // Desktop keeps the pill line; the mobile heading shows the same state as a
  // dot next to the schedule (10/12/2026), like the other meeting screens.
  expect(editor.match(/className="editor-save-line"/g)).toHaveLength(1);
  expect(editor.match(/className="meeting-state"/g)).toHaveLength(1);
});

it("the add buttons wrap instead of leaving the panel", () => {
  rule(
    String.raw`\.editor-add-actions\.desktop-editor-control`,
    "flex-wrap: wrap",
  );
});

it("the meeting data fold asks for a click on desktop", () => {
  expect(editor).toContain(
    '{mobile ? "Tocá para cambiar" : "Clic para cambiar"}',
  );
});
