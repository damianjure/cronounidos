import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readAppCss } from "./helpers/app-css";

const css = readAppCss();
const read = (path: string) => readFileSync(path, "utf8");

// There is no DOM in this suite, so the layout is pinned on the source.
it("the duration sits on the first line of the row, not centred on the card", () => {
  const rule = css.match(
    /\.shell \.editor-timeline \.editor-block \{[^}]*grid-template-areas:([^;]*);/,
  );
  expect(rule?.[1]).toContain('"handle time title duration"');
  expect(rule?.[1]).toContain('"handle meta meta meta"');
});

it("the duration keeps 12px from the card edge", () => {
  expect(css).toMatch(
    /\.shell \.editor-timeline \.editor-block \.duration-field \{[^}]*margin-inline-end:\s*var\(--space-2\)/,
  );
});

it("the add-activity group leaves air before the next card", () => {
  expect(css).toMatch(
    /\.editor-add \{[^}]*margin-bottom:\s*var\(--space-group\)/,
  );
});

it("the drag help draws the shared two-line move icon, not a typed glyph", () => {
  const editor = read("src/components/editor/meeting-editor.tsx");
  expect(editor).toContain("drag-help-icon");
  expect(editor).toContain("MoveIcon");
});

it("the second line is pulled under the title so the two read as one group", () => {
  expect(css).toMatch(
    // -8px, written with the spacing token.
    /\.shell \.editor-timeline \.editor-block \.block-meta \{[^}]*margin-top:\s*calc\(var\(--space-2\) \* -1\)/,
  );
});

it("the row lists the sequential parts of a block, each tappable", () => {
  const row = read("src/components/editor/sortable-block.tsx");
  expect(row).toContain('className="block-parts"');
  expect(row).toContain("partStartLabels");
  expect(row).toMatch(/block-part-duration/);
});

it("a part can be added from the row, with the block duration following the parts", () => {
  const row = read("src/components/editor/sortable-block.tsx");
  const editor = read("src/components/editor/meeting-editor.tsx");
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
  const editor = read("src/components/editor/meeting-editor.tsx");
  expect(editor).toMatch(/<DndContext\s+id="editor-blocks"/);
});
