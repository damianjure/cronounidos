// Unsent form text kept in sessionStorage so a rejected or offline send does
// not lose it. The key carries the user, the text never travels in a URL, and
// signing out sweeps every draft so another account on the same phone sees none.
export const DRAFT_KEY_PREFIX = "crono:draft:";

export type DraftStorage = Pick<
  Storage,
  "getItem" | "setItem" | "removeItem" | "key" | "length"
>;
/** Field name/value pairs, as `FormData` lists them (repeated names allowed). */
export type DraftFields = [string, string][];

export function draftKey(userId: string, form: string) {
  return `${DRAFT_KEY_PREFIX}${userId}:${form}`;
}

export function saveDraft(
  storage: DraftStorage | null,
  userId: string,
  form: string,
  fields: DraftFields,
) {
  try {
    storage?.setItem(draftKey(userId, form), JSON.stringify(fields));
  } catch {
    // Storage denied or full: the draft is a convenience, never a blocker.
  }
}

export function readDraft(
  storage: DraftStorage | null,
  userId: string,
  form: string,
): DraftFields | null {
  try {
    const raw = storage?.getItem(draftKey(userId, form));
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      !Array.isArray(parsed) ||
      !parsed.every(
        (p) =>
          Array.isArray(p) &&
          p.length === 2 &&
          typeof p[0] === "string" &&
          typeof p[1] === "string",
      )
    )
      return null;
    return parsed as DraftFields;
  } catch {
    return null;
  }
}

export function clearDraft(
  storage: DraftStorage | null,
  userId: string,
  form: string,
) {
  try {
    storage?.removeItem(draftKey(userId, form));
  } catch {
    // Nothing to clear.
  }
}

/**
 * Never throws: removes every draft of every person. Runs when the session
 * ends, like clearAllBackups does for the editor's copy.
 */
export function sweepDrafts(storage: DraftStorage | null) {
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(DRAFT_KEY_PREFIX)) keys.push(key);
    }
    for (const key of keys) {
      try {
        storage.removeItem(key);
      } catch {
        // Keep removing the rest.
      }
    }
  } catch {
    // Storage denied: nothing to sweep.
  }
}

/**
 * What the form should do once the page settles: after an error or a failed
 * send the saved text comes back; after anything else the send worked (or
 * nothing was sent), so the draft is dropped.
 */
export function reconcileDraft(
  storage: DraftStorage | null,
  userId: string,
  form: string,
  hasError: boolean,
  sendFailed = false,
): DraftFields | null {
  if (hasError || sendFailed) return readDraft(storage, userId, form);
  clearDraft(storage, userId, form);
  return null;
}

/** Drops fields by name (passwords never go into a draft). */
export function withoutFields(fields: DraftFields, names: Set<string>) {
  return fields.filter(([name]) => !names.has(name));
}

const NO_CONNECTION =
  "No se pudo enviar. Revisá tu conexión: lo escrito sigue acá.";
const SERVER_PROBLEM =
  "No se pudo enviar por un problema nuestro: lo escrito sigue acá. Probá de nuevo en un momento.";

/** A dropped connection says so; any other server error does not blame the network. */
export function sendFailureMessage({
  onLine,
  error,
}: {
  onLine: boolean;
  error: unknown;
}) {
  return !onLine || error instanceof TypeError ? NO_CONNECTION : SERVER_PROBLEM;
}
