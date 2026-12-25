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
  "src/components/editor/block-detail-sheet.tsx",
  "src/components/editor/use-edit-sheet.ts",
  "src/components/editor/use-catalog-additions.ts",
  "src/components/editor/use-publish-flow.tsx",
  "src/components/editor/use-duplicate-meeting.ts",
  "src/components/editor/editor-metadata.tsx",
  "src/components/editor/editor-notices.tsx",
  "src/components/editor/rehearsal-editor.tsx",
  "src/components/editor/use-block-actions.tsx",
  "src/components/editor/editor-timeline.tsx",
  "src/components/editor/use-add-block-dialogs.tsx",
  "src/components/editor/template-sheet.tsx",
  "src/components/editor/use-local-copy.tsx",
  "src/components/editor/editor-view-state.ts",
];

export const readEditorSource = () =>
  EDITOR_FILES.map((path) => readFileSync(path, "utf8")).join("\n");
