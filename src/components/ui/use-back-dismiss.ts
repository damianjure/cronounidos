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

// ---- Dialog entry -------------------------------------------------------

export type BackDismissState = {
  open: boolean;
  entry: "none" | "pushed" | "consumed";
};
export type BackDismissEvent =
  "open" | "popstate" | "close-cancel" | "close-confirm";
export type BackDismissEffect = "push" | "dismiss" | "back" | "consume";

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
      // Landing on the entry a confirmed dialog left behind: nothing to close.
      return { state: { open: false, entry: "none" }, effects: [] };
    case "close-cancel":
      if (!state.open) return { state, effects: [] };
      return { state: { open: false, entry: "none" }, effects: ["back"] };
    case "close-confirm":
      if (!state.open) return { state, effects: [] };
      // A confirmed ConfirmForm usually redirects: never travel back.
      return {
        state: { open: false, entry: "consumed" },
        effects: ["consume"],
      };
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
 * `onBackDismiss` closes it as a cancel. Call `confirmed()` right before the
 * confirming close so the entry is marked consumed instead of popped.
 */
export function useBackDismiss(open: boolean, onBackDismiss: () => void) {
  const id = useId();
  const state = useRef<BackDismissState>({ open: false, entry: "none" });
  const dismiss = useRef(onBackDismiss);
  const confirming = useRef(false);
  useEffect(() => {
    dismiss.current = onBackDismiss;
  }, [onBackDismiss]);

  const run = useCallback(
    (event: BackDismissEvent) => {
      const result = backDismissReducer(state.current, event);
      state.current = result.state;
      for (const effect of result.effects) {
        if (effect === "push")
          window.history.pushState(
            { ...window.history.state, cronoDialog: { id, consumed: false } },
            "",
            location.href,
          );
        else if (effect === "back") window.history.back();
        else if (effect === "consume")
          window.history.replaceState(
            {
              ...window.history.state,
              cronoDialog: { id, consumed: true },
            },
            "",
            location.href,
          );
        else dismiss.current();
      }
    },
    [id],
  );

  useEffect(() => {
    if (open) {
      confirming.current = false;
      run("open");
    } else if (state.current.open) {
      run(confirming.current ? "close-confirm" : "close-cancel");
      confirming.current = false;
    }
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

  return {
    confirmed: () => {
      confirming.current = true;
    },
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
