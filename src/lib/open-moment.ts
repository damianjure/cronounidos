/**
 * Keeps the moment being edited unfolded after the redirect. It is addressed by
 * position: saving a draft creates a new revision with new block ids.
 */
export function openMoment(form: FormData) {
  const moment = form.get("moment");
  return typeof moment === "string" && /^\d{1,3}$/.test(moment)
    ? `&momento=${moment}`
    : "";
}
