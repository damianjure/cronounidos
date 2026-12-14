import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DEFAULT_TIMEZONE } from "@/lib/editor/model";

const css = readFileSync("src/app/globals.css", "utf8");
const editor = readFileSync("src/components/editor/meeting-editor.tsx", "utf8");
const form = readFileSync("src/components/editor/new-meeting-form.tsx", "utf8");

it("the action bar buttons shrink their labels on narrow phones", () => {
  expect(css).toMatch(
    /@media \(max-width: 420px\) \{\s*\.editor-actionbar \{[^}]*\}\s*\.editor-actionbar > button \{[^}]*font-size: var\(--text-sm\);/,
  );
});

it("the timezone is Buenos Aires, a choice in the editor and a fixed default in Nueva reunión", () => {
  expect(DEFAULT_TIMEZONE).toBe("America/Argentina/Buenos_Aires");
  expect(editor).toMatch(/Zona horaria\s*<select/);
  // Nueva reunión no longer offers the choice (V2 E13 · S6, acta L1768): it
  // sends the default as a hidden field instead.
  expect(form).not.toContain('aria-label="Zona horaria"');
  expect(form).toContain('name="timezone"');
});

it("«Publicar» is primary only when there is something to publish; «Guardar ahora» only while there is something to save", () => {
  const publish = [
    ...editor.matchAll(
      /<Button([^>]*)onClick=\{\(\) => void requestPublish\(\)\}/g,
    ),
  ];
  expect(publish.length).toBeGreaterThanOrEqual(2);
  for (const m of publish)
    expect(m[1]).toContain(
      'variant={saveState.publishPrimary ? "default" : "outline"}',
    );
  const save = [
    ...editor.matchAll(
      /<Button([^>]*)onClick=\{\(\) => void persist\(snapshot\)\}[^>]*>\s*\{saveState\.saveLabel\}/g,
    ),
  ];
  expect(save.length).toBeGreaterThanOrEqual(2);
  for (const m of save) {
    expect(m[1]).toContain("disabled={saveState.saveDisabled}");
    expect(m[1]).toContain('variant={dirty ? "default" : "outline"}');
  }
});

it("EDIT-5: crear persona reintenta con el mismo requestId y no se traga el fallo de red", () => {
  expect(editor).toContain("createRequestId(firstName, lastName, teamId)");
  expect(editor).toContain("createRequest.current = null");
  expect(editor).toMatch(/quickCreatePerson\(\{[\s\S]*?\}\)\.catch\(/);
  expect(editor).not.toMatch(/requestId: crypto\.randomUUID\(\),\s*firstName/);
});

it("EDIT-13: la vista previa y los bloques publicados se piden en paralelo", () => {
  expect(editor).toMatch(
    /Promise\.all\(\[\s*loadPublishPreview\(current\.meetingId\),\s*loadPublishedBlocks\(current\.meetingId\),?\s*\]\)/,
  );
});
