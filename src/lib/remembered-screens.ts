/**
 * The main screens are remembered for a few seconds (`unstable_dynamicStaleTime`
 * in each page), so coming back to one is immediate. A server action that calls
 * `revalidatePath` already forgets them all. The editor saves without it, so as
 * not to redraw itself on every autosave: it says so here, and a screen that was
 * drawn before that save is read again when it comes back.
 */
let saves = 0;
const drawnAt = new Map<string, number>();

/** Something was saved without `revalidatePath`. */
export function noteSaved() {
  saves += 1;
}

/** Whether this copy of a screen, shown again, is older than the last save. */
export function isOlderThanLastSave(copy: string) {
  const at = drawnAt.get(copy);
  if (at === undefined) drawnAt.set(copy, saves);
  return at !== undefined && at < saves;
}
