/**
 * Where a form of the unified «Personas» screen returns after saving. Forms
 * drawn by the old screens leave it out and keep returning to their own page.
 * Never a URL: the server action builds the destination from validated ids.
 */
export type Back = "personas" | "equipo";

export function BackField({ back }: { back?: Back }) {
  return back ? <input type="hidden" name="back" value={back} /> : null;
}
