import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { DEFAULT_TIMEZONE } from "@/lib/editor/model";
import {
  readEditorSource,
  readNewMeetingSource,
} from "./helpers/editor-sources";

const editor = readEditorSource();
const form = readNewMeetingSource();

it("the timezone is Buenos Aires, a choice in the editor and a fixed default in Nueva reunión", () => {
  expect(DEFAULT_TIMEZONE).toBe("America/Argentina/Buenos_Aires");
  expect(editor).toMatch(/Zona horaria\s*<select/);
  // Nueva reunión no longer offers the choice (V2 E13 · S6, acta L1768): it
  // sends the default as a hidden field instead.
  expect(form).not.toContain('aria-label="Zona horaria"');
  expect(form).toContain('name="timezone"');
});

it("«Publicar» is primary only when there is something to publish; the save button is only for demo, unconfirmed and «Reintentar»", () => {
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
  const save = editor.match(
    /<Button\s+disabled=\{saveState\.save\.disabled\}[^>]*onClick=\{\(\) => void persist\(snapshot\)\}[^>]*>\s*\{saveState\.save\.label\}/,
  );
  expect(save).not.toBeNull();
  // One control, rendered in both layouts.
  expect(editor.match(/\{saveControl\}/g)?.length).toBe(2);
});

it("EDIT-5: crear persona reintenta con el mismo requestId y no se traga el fallo de red", () => {
  expect(editor).toContain("createRequestId(firstName, lastName, teamId)");
  expect(editor).toContain("createRequest.current = null");
  expect(editor).toMatch(/quickCreatePerson\(\{[\s\S]*?\}\)\.catch\(/);
  expect(editor).not.toMatch(/requestId: crypto\.randomUUID\(\),\s*firstName/);
});

it("EDIT-13: la vista previa y los bloques publicados se piden en paralelo", () => {
  // Next queues the actions of a page: two calls would wait for each other.
  expect(editor.match(/loadPublishCheck\(current\.meetingId\)/g)).toHaveLength(
    1,
  );
  expect(
    readFileSync("src/app/(interno)/cronograma/actions.ts", "utf8"),
  ).toMatch(
    /Promise\.all\(\[\s*readPublishPreview\(client, meetingId\),\s*readPublishedBlocks\(client, meetingId\),?\s*\]\)/,
  );
});
