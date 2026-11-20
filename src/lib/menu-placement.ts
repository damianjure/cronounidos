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
 * bar's rect. A bar hidden with `display:none` reports an all-zero rect and
 * covers nothing, so it is skipped; one scrolled off reports a top at or
 * beyond the viewport and contributes nothing either.
 */
export function bottomInsetFromBars(
  viewportHeight: number,
  bars: { top: number; height: number }[],
): number {
  return bars.reduce(
    (inset, bar) =>
      bar.height > 0 ? Math.max(inset, viewportHeight - bar.top) : inset,
    0,
  );
}
