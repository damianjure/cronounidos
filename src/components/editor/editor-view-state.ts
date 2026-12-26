import {
  editorHeadingSummary,
  editorSaveState,
  publishAction,
} from "@/lib/editor/presentation";
import type { EditorSnapshot, plannedTimes } from "@/lib/editor/model";

/** What the header and the buttons say about the draft on screen. */
export function editorViewState({
  snapshot,
  times,
  busy,
  dirty,
  saveFailed,
  unconfirmed,
  conflict,
  mobile,
  demo,
  canPublish,
  live,
}: {
  snapshot: EditorSnapshot;
  times: ReturnType<typeof plannedTimes>;
  busy: boolean;
  dirty: boolean;
  saveFailed: boolean;
  unconfirmed: boolean;
  conflict: boolean;
  mobile: boolean;
  demo: boolean;
  canPublish: boolean;
  live: boolean;
}) {
  const totalMinutes =
    snapshot.blocks.reduce((total, block) => total + block.durationSeconds, 0) /
    60;
  const end = times.at(-1)?.end;
  const endLabel = end
    ? new Intl.DateTimeFormat("es-AR", {
        timeZone: snapshot.metadata.timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(new Date(end))
    : "—";
  const endDate = end
    ? new Intl.DateTimeFormat("en-CA", {
        timeZone: snapshot.metadata.timezone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(end))
    : "";
  const headingSummary = editorHeadingSummary({
    title: snapshot.metadata.title,
    date: snapshot.metadata.date,
    startLocalTime: snapshot.metadata.startLocalTime,
    endLabel,
    endDate,
    totalMinutes,
    published: Boolean(snapshot.publishedRevisionId),
    unpublishedChanges:
      snapshot.revisionId !== null &&
      snapshot.revisionId !== snapshot.publishedRevisionId,
    busy,
    dirty,
    saveFailed,
    unconfirmed,
    compact: mobile,
    autosave: !demo,
  });
  const saveState = editorSaveState({
    published: Boolean(snapshot.publishedRevisionId),
    unpublishedChanges:
      snapshot.revisionId !== null &&
      snapshot.revisionId !== snapshot.publishedRevisionId,
    busy,
    dirty,
    saveFailed,
    unconfirmed,
    conflict,
    autosave: !demo,
    live,
  });
  const publish = publishAction({
    canPublish,
    busy,
    blockCount: snapshot.blocks.length,
  });
  return { headingSummary, saveState, publish };
}
