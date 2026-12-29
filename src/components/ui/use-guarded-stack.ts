"use client";
import { useEffect, useRef } from "react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useDetailStack } from "@/components/ui/detail-sheet";
import { topEntryOwner } from "@/components/ui/use-back-dismiss";

/**
 * A detail stack that asks before losing what was typed, with the app's own
 * dialog, from its buttons (`leave`) and from the system Back. The dialog is
 * async and Back is not: Back is undone first and the question comes after.
 */
export function useGuardedStack<T>(
  unsaved: () => boolean,
  {
    busy = false,
    description = "Lo que cambiaste se pierde.",
    onDiscard,
    onClosed,
    stays,
  }: {
    /** Nothing closes the sheet while this is true. */
    busy?: boolean;
    description?: string;
    onDiscard?: () => void;
    onClosed?: () => void;
    /** The sheet stays open after saving (see useDetailStack). */
    stays?: boolean;
  } = {},
) {
  const [dialog, confirm] = useConfirm();
  // Already decided to close: saved, or chose to lose what was typed.
  const decided = useRef(false);
  const asking = useRef(false);
  const closeRef = useRef<(after?: () => void) => void>(undefined);
  const close = (after?: () => void) => {
    decided.current = true;
    closeRef.current?.(after);
  };
  const leave = async () => {
    if (busy) return;
    if (decided.current || !unsaved()) return close();
    if (asking.current) {
      // Back over the question: it goes, the sheet stays.
      if (topEntryOwner(history.state) === "dialog") history.back();
      return;
    }
    asking.current = true;
    const lose = await confirm({
      title: "¿Cerrar sin guardar?",
      description,
      confirmLabel: "Cerrar sin guardar",
      discards: true,
      cancelLabel: "Seguir editando",
    });
    asking.current = false;
    if (!lose) return;
    onDiscard?.();
    close();
  };
  const stack = useDetailStack<T>(
    () => {
      // First: a save closes the sheet before React renders «not busy, saved».
      if (decided.current) return true;
      if (busy) return false;
      if (!unsaved()) return true;
      // Back already left the sheet's entry: ask once the stack is back on it.
      window.addEventListener("popstate", () => void leave(), { once: true });
      return false;
    },
    onClosed,
    stays,
  );
  useEffect(() => {
    closeRef.current = stack.close;
  });
  const fresh = (open: (frame: T) => void) => (frame: T) => {
    decided.current = false;
    open(frame);
  };
  return {
    ...stack,
    push: fresh(stack.push),
    openRoot: fresh(stack.openRoot),
    /** Closes, asking first if something would be lost. */
    leave,
    /** Closes without asking: saved, or nothing left to lose. */
    close,
    dialog,
  };
}
