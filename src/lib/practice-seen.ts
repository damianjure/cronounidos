// The invitation to try «Modo práctica» shows until it is opened once. It is
// kept per device: nothing is stored about the person.
const KEY = "crono:practice-seen";

type Store = Pick<Storage, "getItem" | "setItem">;

export function practiceSeen(storage: Store) {
  try {
    return storage.getItem(KEY) !== null;
  } catch {
    // Blocked storage could never be dismissed: don't offer it.
    return true;
  }
}

export function markPracticeSeen(storage: Store) {
  try {
    storage.setItem(KEY, "1");
  } catch {
    // Nothing to remember.
  }
}
