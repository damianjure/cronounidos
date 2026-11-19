export type MenuPlacement = "up" | "down";

export type MenuPlacementInput = {
  triggerTop: number;
  triggerBottom: number;
  panelHeight: number;
  viewportHeight: number;
  /** Space taken at the top by a sticky bar (px from the viewport top). */
  topInset: number;
  /** Space taken at the bottom by a fixed bar (px from the viewport bottom). */
  bottomInset: number;
  gap: number;
};

/** Opens down unless the panel does not fit there and fits better above. */
export function decideMenuPlacement(input: MenuPlacementInput): MenuPlacement {
  const needed = input.panelHeight + input.gap;
  const below = input.viewportHeight - input.bottomInset - input.triggerBottom;
  if (needed <= below) return "down";
  const above = input.triggerTop - input.topInset;
  if (needed <= above) return "up";
  return above > below ? "up" : "down";
}

/**
 * Pixels covered at the bottom of the viewport by fixed bars, given each
 * visible bar's top edge (a bar scrolled off or hidden reports >= viewport).
 */
export function bottomInsetFromBars(
  viewportHeight: number,
  barTops: number[],
): number {
  return barTops.reduce(
    (inset, top) => Math.max(inset, viewportHeight - top),
    0,
  );
}
