import { readFileSync } from "node:fs";

/**
 * meeting-editor.tsx and the files split out of it. Assertions about «the
 * editor» read them together, so none of them loses reach when code moves.
 */
export const EDITOR_FILES = [
  "src/components/editor/meeting-editor.tsx",
  "src/components/editor/use-editor-persistence.ts",
  "src/components/editor/use-block-reorder.ts",
  "src/components/editor/editor-header.tsx",
];

export const readEditorSource = () =>
  EDITOR_FILES.map((path) => readFileSync(path, "utf8")).join("\n");
