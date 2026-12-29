import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";
import { readEditorSource } from "./helpers/editor-sources";

const css = readAppCss();
const read = (path: string) => readFileSync(path, "utf8");

// There is no DOM in this suite, so the layout is pinned on the source.
it("time and duration share the first line, the capsule at the left and «Mover» at the end", () => {
  const rule = css.match(
    /\.shell \.editor-timeline \.editor-block \{[^}]*grid-template-areas:([^;]*);/,
  );
  expect(rule?.[1]).toContain('"capsule time duration handle"');
  expect(rule?.[1]).toContain('"capsule title title handle"');
  expect(rule?.[1]).toContain('"capsule meta meta handle"');
});

it("the add-activity group leaves air before the next card", () => {
  expect(css).toMatch(
    /\.editor-add \{[^}]*margin-bottom:\s*var\(--space-group\)/,
  );
});

it("the drag help draws the shared two-line move icon, not a typed glyph", () => {
  const editor = readEditorSource();
  expect(editor).toContain("drag-help-icon");
  expect(editor).toContain("MoveIcon");
});

it("the row lists the sequential parts of a block, each tappable", () => {
  const row = read("src/components/editor/sortable-block.tsx");
  expect(row).toContain('className="block-parts"');
  expect(row).toContain("partStartLabels");
  expect(row).toMatch(/block-part-duration/);
});

it("a part can be added from the row, with the block duration following the parts", () => {
  const row = read("src/components/editor/sortable-block.tsx");
  const editor = readEditorSource();
  expect(row).toContain('className="block-part-add"');
  expect(row).toContain("onAddPart");
  expect(editor).toContain("onAddPart={() => addPart(b.clientKey)}");
  expect(editor).toMatch(/addPart[\s\S]{0,900}withPartsDuration/);
  expect(css).toMatch(/\.block-part-add \{[^}]*min-height:\s*44px/);
});

it("the team summary keeps two chips and the completed-teams toggle in the same row", () => {
  const faces = read("src/components/meeting/cronograma-faces.tsx");
  expect(faces).toContain("const MAX_CHIPS = 2;");
  expect(faces).toMatch(
    /<ul className="team-chips"[\s\S]*className="team-done"[\s\S]*<\/ul>/,
  );
});

it("the drag context has a fixed id so the server and client agree on its aria ids", () => {
  const editor = readEditorSource();
  expect(editor).toMatch(/<DndContext\s+id="editor-blocks"/);
});
