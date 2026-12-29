import {
  isFreeBlock,
  isHeaderBlock,
  type EditorBlock,
} from "@/lib/editor/model";
import { rowPeople } from "@/lib/editor/presentation";

type Item = Pick<
  EditorBlock,
  | "clientKey"
  | "kind"
  | "durationSeconds"
  | "responsibles"
  | "guests"
  | "blockTypeId"
>;

/**
 * Time and number of activities of each section: the blocks between a header
 * and the next one (free time counts as time, not as an activity). Blocks
 * before the first header belong to no section.
 */
export function sectionTotals(blocks: Item[]) {
  const totals = new Map<string, { seconds: number; count: number }>();
  let current: { seconds: number; count: number } | null = null;
  for (const block of blocks) {
    if (isHeaderBlock(block)) {
      current = { seconds: 0, count: 0 };
      totals.set(block.clientKey, current);
    } else if (current) {
      current.seconds += block.durationSeconds;
      if (!isFreeBlock(block)) current.count += 1;
    }
  }
  return totals;
}

/**
 * The activities that still lack somebody in charge, in program order. Headers
 * and free time never need one. `covered` lets the caller skip an activity
 * that has its person some other way (Alabanza's shared leader).
 */
export function blocksToComplete<T extends Item>(
  blocks: T[],
  covered: (block: T) => boolean = () => false,
) {
  return blocks.filter(
    (block) =>
      !isHeaderBlock(block) &&
      !isFreeBlock(block) &&
      rowPeople(block, []).empty &&
      !covered(block),
  );
}

// One wording for the same count in the editor and in «Armado» (D2, owner,
// 21/12/2026): say what is missing, never «N de M con responsable».
export function missingResponsiblesLabel(missing: number) {
  if (missing === 0) return "Todas con responsable";
  if (missing === 1) return "Falta 1 responsable";
  return `Faltan ${missing} responsables`;
}
