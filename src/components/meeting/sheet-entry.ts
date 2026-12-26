import { stampSeq, topEntryOwner } from "@/components/ui/use-back-dismiss";

const OWNER = "meeting-sheet";

/** The entry the open sheet is on: its address and its own number. */
export type Placed = { href: string; id: number };

type Win = {
  history: Pick<
    History,
    "state" | "pushState" | "replaceState" | "back" | "go"
  >;
  location: { href: string };
};
export type SheetScreen = {
  isOpen: () => boolean;
  /** False when Back has to go one sheet up, or something typed would be lost. */
  canClose: () => boolean;
  close: () => void;
  /** Back, with the sheet still on screen: goes one sheet up, asking first. */
  stepBack: () => void;
};

/**
 * One same-URL history entry while the sheet of a screen is open, so the system
 * Back acts on the sheet and not on the screen. Unlike useDetailStack, this
 * sheet outlives its saves: a save adds another entry or rewrites this one, and
 * may mount the screen again, so the entry is checked after every render.
 */
export function createSheetEntry(
  win: Win,
  screen: SheetScreen,
  placedAt?: Placed,
) {
  let placed = placedAt;
  let landing: (() => void) | undefined;
  // An entry may copy the marks of the one below: the address tells them apart.
  const markedId = (): number | undefined => {
    const found = win.history.state?.cronoDetail;
    return found?.owner === OWNER && found.href === win.location.href
      ? found.id
      : undefined;
  };
  const dialogOnTop = () => topEntryOwner(win.history.state) === "dialog";
  const leaveEntry = () => {
    placed = undefined;
    landing = sync;
    win.history.back();
  };
  /** After every render, and once a Back of ours landed. */
  function sync() {
    if (landing || dialogOnTop()) return;
    const { state } = win.history;
    const { href } = win.location;
    const id = markedId();
    if (!screen.isOpen()) {
      if (id !== undefined || placed?.href === href) leaveEntry();
      else placed = undefined;
      return;
    }
    if (id !== undefined) {
      placed = { href, id };
      return;
    }
    // Same address: rewritten by a save, or added by it. Either way it becomes
    // the entry of the sheet, and the number leaves out the ones before.
    const rewrite = placed?.href === href;
    placed = { href, id: Math.random() };
    const cronoDetail = { owner: OWNER, depth: 1, ...placed };
    if (rewrite) win.history.replaceState({ ...state, cronoDetail }, "", href);
    else win.history.pushState(stampSeq(state, { cronoDetail }), "", href);
  }
  return {
    sync,
    placedAt: () => placed,
    popped: () => {
      // The dialog over the sheet closes itself.
      if (dialogOnTop()) return;
      const landed = landing;
      landing = undefined;
      if (landed) return landed();
      const id = markedId();
      if (!screen.isOpen()) {
        // The entry of a sheet that is no longer there: one more.
        if (id !== undefined) leaveEntry();
        return;
      }
      // A menu or a dialog closed over the sheet. Any other number is an entry
      // left by an earlier save: Back was for the sheet.
      if (id !== undefined && id === placed?.id) return;
      if (screen.canClose()) {
        placed = undefined;
        screen.close();
        return;
      }
      // Forward and not a new entry: browsers skip on Back the entries added
      // without a tap.
      landing = screen.stepBack;
      win.history.go(1);
    },
  };
}
