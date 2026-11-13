/** Decides what a pointer movement means for a row: only a clear horizontal
 * swipe counts; short or mostly vertical movement is a tap or a scroll. */
export function swipeReveal(
  dx: number,
  dy: number,
): "reveal" | "hide" | "none" {
  if (Math.abs(dx) <= 48 || Math.abs(dx) <= Math.abs(dy) * 1.5) return "none";
  return dx < 0 ? "reveal" : "hide";
}
