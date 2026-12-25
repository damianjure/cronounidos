/**
 * A form that shares the screen with others (see `SideForm`) says how its
 * action must end: «errors», only a refusal stays; «all», a save stays too,
 * because a redirect remounts the page and loses what is typed in the others.
 * Without the field the action redirects as always.
 */
export const STAY = "stay";
export const staysOnError = (form: FormData) => form.has(STAY);
export const staysOnSave = (form: FormData) => form.get(STAY) === "all";
