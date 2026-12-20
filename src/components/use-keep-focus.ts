"use client";
import { useEffect, useLayoutEffect, useRef } from "react";

const focusLost = () =>
  !document.activeElement || document.activeElement === document.body;

/**
 * A button that disables itself while it works drops the focus to the page, and
 * a screen reader starts again from the top. This gives it back when it ends.
 */
export function useKeepFocus(pending: boolean) {
  const used = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (pending) {
      const active = document.activeElement;
      used.current =
        active instanceof HTMLElement && active !== document.body
          ? active
          : null;
      return;
    }
    const target = used.current;
    used.current = null;
    if (target?.isConnected && focusLost())
      target.focus({ preventScroll: true });
  }, [pending]);
}

/** Takes the focus only when the control that had it is gone. */
export function useFocusIfLost<T extends HTMLElement>(once = false) {
  const ref = useRef<T>(null);
  const done = useRef(false);
  useEffect(() => {
    if (once && done.current) return;
    // After the closing sheet or dialog tried to give the focus back.
    const timer = setTimeout(() => {
      done.current = true;
      if (focusLost()) ref.current?.focus({ preventScroll: true });
    }, 100);
    return () => clearTimeout(timer);
  });
  return ref;
}
