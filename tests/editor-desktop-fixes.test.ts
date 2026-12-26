import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";
import { readEditorSource } from "./helpers/editor-sources";

const css = readAppCss();
const desktop = css.slice(css.indexOf("/* Desktop editor 08/12/2026"));
const editor = readEditorSource();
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
  // Desktop keeps the pill line; the mobile heading shows the same pill under
  // the schedule, apart from the save state (22/12/2026).
  expect(editor.match(/className="editor-save-line"/g)).toHaveLength(1);
  expect(editor).not.toContain("editor-mobile-chip");
});

it("the add buttons wrap instead of leaving the panel", () => {
  rule(
    String.raw`\.editor-add-actions\.desktop-editor-control`,
    "flex-wrap: wrap",
  );
});

it("the meeting data fold asks for a click on desktop", () => {
  expect(editor).toContain(
    '{mobile ? "Título, fecha, hora, tipo y serie" : "Clic para cambiar"}',
  );
});
