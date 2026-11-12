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

it("the timezone is Buenos Aires, offered as a choice and not free text", () => {
  expect(DEFAULT_TIMEZONE).toBe("America/Argentina/Buenos_Aires");
  expect(editor).toMatch(/Zona horaria\s*<select/);
  expect(form).toMatch(
    /aria-label="Zona horaria"[\s\S]*?<select|<select[\s\S]*?aria-label="Zona horaria"/,
  );
  expect(form).toContain("Buenos Aires (Argentina)");
});

it("«Publicar» is not the primary button next to «Guardar ahora»", () => {
  const publish = [
    ...editor.matchAll(
      /<Button([^>]*)onClick=\{\(\) => void requestPublish\(\)\}/g,
    ),
  ];
  expect(publish.length).toBeGreaterThanOrEqual(2);
  for (const m of publish) expect(m[1]).toContain('variant="outline"');
  const save = [
    ...editor.matchAll(
      /<Button([^>]*)onClick=\{\(\) => void persist\(snapshot\)\}[^>]*>\s*Guardar ahora/g,
    ),
  ];
  expect(save.length).toBeGreaterThanOrEqual(2);
  for (const m of save) expect(m[1]).not.toContain('variant="outline"');
});
