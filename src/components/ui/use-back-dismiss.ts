"use client";
import { useCallback, useEffect, useId, useRef } from "react";

// Dialogs and menus push their own same-URL history entry so the system Back
// closes them instead of leaving the screen. Next's own history fields are
// preserved (same shape detail-sheet.tsx uses).

type HistoryMarker = {
  cronoDetail?: unknown;
  cronoDialog?: { consumed?: boolean } | null;
  cronoMenu?: boolean;
} | null;

/**
 * The browser keeps an entry's state across a reload, but nothing is open on a
 * page that just loaded. With the old marks a sheet opened from there did not
 * close. Returns the state without them, or null when there is nothing to clear.
 */
export function withoutMarks(state: Record<string, unknown> | null) {
  if (!state?.cronoDetail && !state?.cronoDialog && !state?.cronoMenu)
    return null;
  const rest = { ...state };
  delete rest.cronoDetail;
  delete rest.cronoDialog;
  delete rest.cronoMenu;
  return rest;
}
// On load, before anything can open: every mark comes from this module's users.
if (typeof window !== "undefined") {
  const clean = withoutMarks(window.history.state);
  if (clean) window.history.replaceState(clean, "", window.location.href);
}

// ---- Entry counting -----------------------------------------------------

type SeqState =
  { cronoSeq?: unknown; [key: string]: unknown } | null | undefined;

export function currentSeq(state: SeqState): number {
  return typeof state?.cronoSeq === "number" ? state.cronoSeq : 0;
}
/** State for a new entry: keeps Next's fields and counts one more entry. */
export function stampSeq<E extends Record<string, unknown>>(
  state: SeqState,
  extra: E,
) {
  return { ...state, ...extra, cronoSeq: currentSeq(state) + 1 };
}
/**
 * history.go() delta that lands on the entry below a sheet, however many
 * menus/dialogs were pushed above it. Falls back to the sheet's own depth when
 * the count was lost (Next replaced the state).
 */
export function stepsToBase(
  baseSeq: number,
  state: SeqState,
  depthFallback: number,
): number {
  const seq = state?.cronoSeq;
  if (typeof seq === "number" && seq > baseSeq) return baseSeq - seq;
  return -depthFallback;
}

/**
 * For a sheet that stays open after saving: the save refreshes the page and
 * Next rewrites the entry without the sheet's mark. Returns the state with the
 * mark of the level the sheet is on, or null when there is nothing to fix.
 */
export function keptMark(
  state: SeqState,
  { owner, depth, baseSeq }: { owner: string; depth: number; baseSeq: number },
) {
  if (!depth || topEntryOwner(state as HistoryMarker) === "dialog") return null;
  const mark = state?.cronoDetail as
    { owner?: string; depth?: number } | undefined;
  const cronoSeq = baseSeq + depth;
  if (
    mark?.owner === owner &&
    mark.depth === depth &&
    currentSeq(state) === cronoSeq
  )
    return null;
  return { ...state, cronoDetail: { owner, depth }, cronoSeq };
}

/**
 * The same for a dialog that others open on top of: without its mark, the pop
 * that closes the upper one would look like a Back for this one too.
 */
export function keptDialogMark(
  state: SeqState,
  { id, seq }: { id: string; seq: number },
) {
  if (topEntryOwner(state as HistoryMarker) !== "none") return null;
  return { ...state, cronoDialog: { id, consumed: false }, cronoSeq: seq };
}

// ---- Dialog entry -------------------------------------------------------

export type BackDismissState = {
  open: boolean;
  entry: "none" | "pushed";
};
export type BackDismissEvent =
  "open" | "popstate" | "close-cancel" | "close-confirm";
export type BackDismissEffect = "push" | "dismiss" | "back";

export function backDismissReducer(
  state: BackDismissState,
  event: BackDismissEvent,
): { state: BackDismissState; effects: BackDismissEffect[] } {
  switch (event) {
    case "open":
      if (state.open) return { state, effects: [] };
      return { state: { open: true, entry: "pushed" }, effects: ["push"] };
    case "popstate":
      if (state.open)
        return {
          state: { open: false, entry: "none" },
          effects: ["dismiss"],
        };
      // Landing after a confirmed dialog retired its entry: nothing to close.
      return { state: { open: false, entry: "none" }, effects: [] };
    case "close-cancel":
    case "close-confirm":
      // Both retire the dialog's own entry. A confirm waits for that pop
      // before the caller runs its action (see retire()), so a redirect or a
      // server action never leaves a dead entry behind.
      if (!state.open) return { state, effects: [] };
      return { state: { open: false, entry: "none" }, effects: ["back"] };
  }
}

/** Who owns the top history entry: a dialog open over a sheet, the sheet, or nobody. */
export function topEntryOwner(
  state: HistoryMarker | undefined,
): "dialog" | "sheet" | "none" {
  if (state?.cronoDialog && !state.cronoDialog.consumed) return "dialog";
  if (state?.cronoDetail) return "sheet";
  return "none";
}

/**
 * Wires a dialog to the system Back. `open` is the dialog's own open flag;
 * `onBackDismiss` closes it as a cancel. Before running a confirmed action,
 * `await retire()`: it pops the dialog's own entry and resolves once the pop
 * landed, so the action (and any redirect) starts on a clean stack. Call
 * `keep()` right before opening another dialog on top of this one.
 */
export function useBackDismiss(open: boolean, onBackDismiss: () => void) {
  const id = useId();
  const state = useRef<BackDismissState>({ open: false, entry: "none" });
  const seq = useRef(0);
  const dismiss = useRef(onBackDismiss);
  useEffect(() => {
    dismiss.current = onBackDismiss;
  }, [onBackDismiss]);

  const run = useCallback(
    (event: BackDismissEvent) => {
      const result = backDismissReducer(state.current, event);
      state.current = result.state;
      for (const effect of result.effects) {
        if (effect === "push") {
          const entry = stampSeq(window.history.state, {
            cronoDialog: { id, consumed: false },
          });
          seq.current = entry.cronoSeq;
          window.history.pushState(entry, "", location.href);
        } else if (effect === "back") window.history.back();
        else dismiss.current();
      }
    },
    [id],
  );

  useEffect(() => {
    if (open) run("open");
    else if (state.current.open) run("close-cancel");
  }, [open, run]);

  useEffect(() => {
    if (!open) return;
    const onPop = () => {
      const marker = window.history.state?.cronoDialog;
      // Still on our entry (e.g. a nested Back we do not own): keep waiting.
      if (marker && !marker.consumed && marker.id === id) return;
      run("popstate");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open, id, run]);

  const retire = useCallback(
    () =>
      new Promise<void>((resolve) => {
        if (!state.current.open) return resolve();
        const finish = () => {
          window.removeEventListener("popstate", finish);
          window.clearTimeout(timer);
          resolve();
        };
        const timer = window.setTimeout(finish, 500);
        window.addEventListener("popstate", finish);
        run("close-confirm");
      }),
    [run],
  );
  const keep = useCallback(() => {
    if (!state.current.open) return;
    const kept = keptDialogMark(window.history.state, { id, seq: seq.current });
    if (kept) window.history.replaceState(kept, "", location.href);
  }, [id]);
  return { retire, keep };
}

// ---- Panel entry --------------------------------------------------------

type PanelWin = {
  history: Pick<History, "state" | "pushState" | "back">;
  location: { href: string };
};

/**
 * One history entry shared by every open panel of a kind (the duration buttons
 * of the editor's rows), so Back closes them and closing them in any order
 * leaves no dead step. Wire `popped` to popstate.
 */
export function createPanelEntry(win: PanelWin, id: string) {
  const panels = new Set<() => void>();
  let landing: (() => void) | undefined;
  const onTop = () => {
    const marker = (win.history.state as HistoryMarker | undefined)
      ?.cronoDialog as { id?: string; consumed?: boolean } | undefined;
    return Boolean(marker && !marker.consumed && marker.id === id);
  };
  return {
    open: (close: () => void) => {
      panels.add(close);
      if (!onTop())
        win.history.pushState(
          stampSeq(win.history.state as SeqState, {
            cronoDialog: { id, consumed: false },
          }),
          "",
          win.location.href,
        );
    },
    /** Before closing by hand: resolves once the entry is gone. */
    leave: (close: () => void) =>
      new Promise<void>((resolve) => {
        if (!panels.delete(close) || panels.size || !onTop()) return resolve();
        const timer = setTimeout(() => landing?.(), 500);
        landing = () => {
          clearTimeout(timer);
          landing = undefined;
          resolve();
        };
        win.history.back();
      }),
    /** The panel left the screen: forget it, the history stays put. */
    drop: (close: () => void) => void panels.delete(close),
    popped: () => {
      if (landing) return landing();
      if (onTop()) return;
      const open = [...panels];
      panels.clear();
      for (const close of open) close();
    },
  };
}

/**
 * A tap that leaves the screen (a link, a send) while a panel owns a history
 * entry: hold it, take the entry off, then do it again, once.
 */
export function createRetireFirst<T>(
  retire: () => Promise<unknown>,
  replay: (what: T) => void,
) {
  let busy = false;
  let replaying = false;
  return async (
    event: Pick<Event, "preventDefault" | "stopPropagation">,
    what: T,
  ) => {
    if (replaying) return;
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    busy = true;
    await retire();
    replaying = true;
    replay(what);
    replaying = false;
    busy = false;
  };
}

// ---- Menu entry ---------------------------------------------------------

export type MenuHistoryState = { pushed: boolean };
export type MenuHistoryEvent =
  | { type: "menu-open" }
  | { type: "menu-close"; anyOpen: boolean }
  | { type: "popstate"; markerOnTop: boolean; anyOpen: boolean }
  | { type: "route-change" };
export type MenuHistoryEffect = "push" | "back" | "close-menus";

export function menuHistoryReducer(
  state: MenuHistoryState,
  event: MenuHistoryEvent,
): { state: MenuHistoryState; effects: MenuHistoryEffect[] } {
  switch (event.type) {
    case "menu-open":
      if (state.pushed) return { state, effects: [] };
      return { state: { pushed: true }, effects: ["push"] };
    case "menu-close":
      if (!state.pushed || event.anyOpen) return { state, effects: [] };
      return { state: { pushed: false }, effects: ["back"] };
    case "popstate":
      if (event.anyOpen && !event.markerOnTop)
        return { state: { pushed: false }, effects: ["close-menus"] };
      // A stale menu entry (left behind by a navigation): skip it.
      if (!event.anyOpen && event.markerOnTop && !state.pushed)
        return { state, effects: ["back"] };
      return {
        state: { pushed: event.markerOnTop && state.pushed },
        effects: [],
      };
    case "route-change":
      return { state: { pushed: false }, effects: ["close-menus"] };
  }
}

type HeldClick = Pick<
  MouseEvent,
  "isTrusted" | "target" | "preventDefault" | "stopImmediatePropagation"
>;

/**
 * Takes a closed menu's entry off the history. history.back() lands later: a
 * dialog opened meanwhile would close, and a save already sent would lose its
 * answer. So it goes back as soon as the menu closes, and a click that comes
 * before the Back has landed waits for it.
 */
export function createMenuRetirer(
  win: {
    history: { state: unknown; back: () => void };
    setTimeout: (run: () => void, ms: number) => unknown;
  },
  menuOpen: () => boolean,
  repeat: (click: HeldClick) => void,
) {
  let seq = 0;
  let turn = 0;
  let leaving = false;
  let held: HeldClick | null = null;
  const release = (from: number) => {
    if (!leaving || from !== turn) return;
    leaving = false;
    const click = held;
    held = null;
    if (click) repeat(click);
  };
  return {
    /** Right after the menu's entry was pushed. */
    pushed: () => {
      seq = currentSeq(win.history.state as SeqState);
    },
    retire: () => {
      // Entries copy the marks of the one below: only the count tells them
      // apart. One left below a dialog is skipped by the reducer.
      const top = win.history.state as SeqState;
      if (menuOpen() || !top?.cronoMenu || currentSeq(top) !== seq) return;
      leaving = true;
      const mine = ++turn;
      win.history.back();
      // In case the Back never lands.
      win.setTimeout(() => release(mine), 500);
    },
    /** popstate: let every listener see it first. */
    landed: () => {
      const mine = turn;
      if (leaving) win.setTimeout(() => release(mine), 0);
    },
    click: (event: HeldClick) => {
      if (!leaving || !event.isTrusted) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      held = event;
    },
  };
}

/** The current history state without what Next adds by itself. */
export function mine() {
  const state = {
    ...(window.history.state as Record<string, unknown> | null),
  };
  delete state.__NA;
  delete state.__PRIVATE_NEXTJS_INTERNALS_TREE;
  return state;
}
