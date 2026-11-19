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
 * What the form should do once the page settles: after an error the saved text
 * comes back; after anything else the send worked (or nothing was sent), so
 * the draft is dropped.
 */
export function reconcileDraft(
  storage: DraftStorage | null,
  userId: string,
  form: string,
  hasError: boolean,
): DraftFields | null {
  if (hasError) return readDraft(storage, userId, form);
  clearDraft(storage, userId, form);
  return null;
}
