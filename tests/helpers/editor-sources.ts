import { readFileSync } from "node:fs";

const readAll = (paths: string[]) =>
  paths.map((path) => readFileSync(path, "utf8")).join("\n");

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

export const readEditorSource = () => readAll(EDITOR_FILES);

/** detail-panel.tsx and the files split out of it, read together as well. */
export const DETAIL_PANEL_FILES = [
  "src/components/editor/detail-panel.tsx",
  "src/components/editor/detail-menu.tsx",
  "src/components/editor/detail-activity-tab.tsx",
  "src/components/editor/detail-people-tab.tsx",
  "src/components/editor/use-detail-responsibles.ts",
  "src/components/editor/detail-songs-tab.tsx",
  "src/components/editor/detail-more-tab.tsx",
  "src/components/editor/detail-parallel.tsx",
  "src/components/editor/detail-advanced.tsx",
];

export const readDetailPanelSource = () => readAll(DETAIL_PANEL_FILES);

/** new-meeting-form.tsx and the files split out of it, read together as well. */
const NEW_MEETING_FILES = [
  "src/components/editor/new-meeting-form.tsx",
  "src/components/editor/new-meeting-source.tsx",
  "src/components/editor/new-meeting-teams.tsx",
  "src/components/editor/new-meeting-options.tsx",
  "src/components/editor/base-answers.tsx",
  "src/components/editor/use-meeting-day.ts",
  "src/components/editor/creation-notices.tsx",
  "src/components/editor/new-rehearsal-form.tsx",
];

export const readNewMeetingSource = () => readAll(NEW_MEETING_FILES);
