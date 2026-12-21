import { expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement as h } from "react";
import { SortableBlock } from "@/components/editor/sortable-block";
import { blockSchema, type EditorBlock } from "@/lib/editor/model";
import { cssValue } from "./helpers/css-rules";
import { shouldAutosave } from "@/lib/editor/autosave";

const editor = readFileSync("src/components/editor/meeting-editor.tsx", "utf8");
const uid = (n: number) =>
  `80000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const block = (extra: Partial<EditorBlock> = {}): EditorBlock =>
  blockSchema.parse({
    id: null,
    clientKey: uid(100),
    blockTypeId: null,
    teamId: null,
    name: "Bienvenida",
    durationSeconds: 300,
    visibility: "public",
    notes: "",
    fieldSchema: [],
    customFields: {},
    songIds: [],
    announcementIds: [],
    messageIds: [],
    resourceIds: [],
    responsibles: [],
    subactivities: [],
    ...extra,
  });
const row = (b: EditorBlock, onPickPeople?: () => void) =>
  renderToStaticMarkup(
    h(SortableBlock, {
      block: b,
      people: [{ id: uid(1), name: "Ana Martínez" }],
      time: { label: "10:00", dayOffset: 0 },
      index: 0,
      count: 1,
      selected: false,
      busy: false,
      keyboardActive: false,
      keyboardTarget: false,
      onKeyboardToggle: () => {},
      onKeyboardMove: () => {},
      onKeyboardCancel: () => {},
      onSelect: () => {},
      onPickPeople,
      onMove: () => {},
    }),
  ).replaceAll("<!-- -->", "");

it("«Sin responsable · Elegir ›» is a button when the activity has nobody", () => {
  const html = row(block(), () => {});
  expect(html).toMatch(
    /<button type="button" class="[^"]*block-people-pick[^"]*">Sin responsable · Elegir/,
  );
});
it("an activity with people shows no «Elegir» button", () => {
  const html = row(
    block({
      responsibles: [
        { assignmentId: null, personId: uid(1), teamId: null, roleId: null },
      ],
    }),
    () => {},
  );
  expect(html).not.toContain("block-people-pick");
  expect(html).toContain("Ana M.");
});
it("without the handler the row keeps its plain text", () => {
  const html = row(block());
  expect(html).not.toContain("block-people-pick");
  expect(html).toContain("Sin responsable");
});
it("the button is at least 44 px tall", () => {
  const height = cssValue(".block-people-pick", "min-height") ?? "0";
  expect(height).toBe("44px");
});
it("the row button and «Para completar» open the activity on «Personas»", () => {
  expect(editor).toContain('openEdit(key, "personas")');
  expect(editor).toContain('selectBlock(key, "personas")');
  expect(editor).toContain("onPickPeople={() => pickPeople(b.clientKey)}");
  expect(editor).toMatch(
    /goToComplete[\s\S]{0,700}pickPeople\(target\.clientKey\)/,
  );
  // Tapping the rest of the row still opens «Datos».
  expect(editor).toContain('tab: DetailTab = "datos"');
});
it("the editor button says what is missing, like «Armado»", () => {
  expect(editor).toContain(
    "const missingLabel = missingResponsiblesLabel(toComplete.length)",
  );
  expect(editor).toContain("<span>{missingLabel}</span>");
  expect(editor).not.toContain("Para completar:");
});
it("the publish count is the same one «Para completar» uses", () => {
  expect(editor).toMatch(
    /const withoutResponsible = blocksToComplete\(\s*current\.blocks,\s*coveredByWorship,\s*\)\.length/,
  );
  expect(editor).toContain(
    "const toComplete = blocksToComplete(snapshot.blocks, coveredByWorship)",
  );
});
it("autosave does not run in the demo, after a failed save or when unconfirmed", () => {
  const ok = { dirty: true, busy: false, saveFailed: false, demo: false };
  expect(shouldAutosave(ok)).toBe(true);
  expect(shouldAutosave({ ...ok, demo: true })).toBe(false);
  // «Guardado sin confirmar» also sets saveFailed, so it never retries alone.
  expect(shouldAutosave({ ...ok, saveFailed: true })).toBe(false);
});
it("the bar swaps the button for a status text; the manual button survives for demo and «Reintentar»", () => {
  expect(editor).toContain("autosave: !demo");
  expect(editor).toContain('className="editor-save-status"');
  expect(editor).toContain("{saveState.failureLabel}");
  expect(editor).not.toContain("saveState.saveLabel");
});
