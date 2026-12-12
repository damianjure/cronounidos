import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync("src/app/globals.css", "utf8");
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

it("the drag hint draws the shared two-line move icon, not a typed glyph", () => {
  const editor = read("src/components/editor/meeting-editor.tsx");
  expect(editor).toContain("editor-hint-icon");
  expect(editor).toContain("MoveIcon");
});
