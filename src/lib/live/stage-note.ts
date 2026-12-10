import type { LiveMenuAction } from "./menu";

/** Note shown in the stage view's «Sigue» card: the same text and the same
 *  audience as «Ver indicación del bloque» (whoever has "note" in the menu). */
export function stageNextNote(
  menu: { everyone: LiveMenuAction[]; leaders?: LiveMenuAction[] },
  next: { liveNote: string | null } | null | undefined,
): string | null {
  if (!menu.everyone.includes("note")) return null;
  const text = next?.liveNote?.trim();
  return text ? text : null;
}
