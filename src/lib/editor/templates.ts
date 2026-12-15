import {
  emptyBlock,
  snapshotSchema,
  type EditorBlock,
  type EditorSnapshot,
  type BlockTemplateShape,
} from "./model";
import { minutesLabel } from "@/lib/live/model";

/** Template instances are detached from every revision and confirmation. */
export function templateBlocks(snapshot: EditorSnapshot) {
  const valid = snapshotSchema.parse(snapshot);
  return valid.blocks.map((block) => ({
    ...block,
    id: null,
    clientKey: crypto.randomUUID(),
    responsibles: block.responsibles.map((responsible) => ({
      ...responsible,
      assignmentId: null,
    })),
    subactivities: block.subactivities.map((sub) => ({
      ...sub,
      clientKey: crypto.randomUUID(),
    })),
  }));
}

/** What a reusable block template stores: the block's own content, never
 * people (they change) nor catalog links that belong to one meeting. */
export function blockTemplateDefinition(block: EditorBlock) {
  return {
    name: block.name,
    durationSeconds: block.durationSeconds,
    visibility: block.visibility,
    blockTypeId: block.blockTypeId,
    notes: block.notes,
    liveNote: block.liveNote,
    parts: block.parts.map((part) => ({
      clientKey: part.clientKey,
      title: part.title,
      durationSeconds: part.durationSeconds,
      note: part.note,
      areaNotes: { ...part.areaNotes },
    })),
  };
}
export type BlockTemplateDefinition = ReturnType<
  typeof blockTemplateDefinition
>;

/** A fresh, detached block built from a stored template. */
export function blockFromTemplate(
  definition: BlockTemplateDefinition | BlockTemplateShape,
) {
  return {
    ...emptyBlock(definition.name),
    name: definition.name,
    durationSeconds: definition.durationSeconds,
    visibility: definition.visibility ?? "public",
    blockTypeId: definition.blockTypeId ?? null,
    notes: definition.notes ?? "",
    liveNote: definition.liveNote ?? "",
    parts: definition.parts.map((part) => ({
      ...part,
      clientKey: crypto.randomUUID(),
      personId: null,
      areaNotes: { ...part.areaNotes },
    })),
  } satisfies EditorBlock;
}

/**
 * What a meeting template holds, for its row in «Plantillas»: how many
 * activities and how long they run in total. Only the main schedule counts
 * (the parallel subactivities sit inside their activity), and a section
 * header is a title, not an activity.
 */
export function templateSummary(definition: unknown) {
  const blocks = (definition as { blocks?: unknown } | null)?.blocks;
  if (!Array.isArray(blocks)) return { count: 0, seconds: 0 };
  let seconds = 0;
  for (const block of blocks) {
    const value = (block as { durationSeconds?: unknown } | null)
      ?.durationSeconds;
    if (typeof value === "number" && Number.isFinite(value) && value > 0)
      seconds += value;
  }
  const headers = blocks.filter(
    (block) => (block as { kind?: unknown } | null)?.kind === "header",
  ).length;
  return { count: blocks.length - headers, seconds };
}

/** «6 actividades · 1 h 15 min», «1 actividad · 30 min» or «Sin actividades». */
export function templateSummaryLabel(definition: unknown) {
  const { count, seconds } = templateSummary(definition);
  if (!count) return "Sin actividades";
  return `${count} ${count === 1 ? "actividad" : "actividades"} · ${minutesLabel(seconds)}`;
}
