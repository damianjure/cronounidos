"use client";
import { useEffect, useRef } from "react";
/** Keep keyboard position when an inline review replaces its trigger. */
export function useReviewFocus(open: boolean) {
  const trigger = useRef<HTMLButtonElement>(null),
    confirm = useRef<HTMLButtonElement>(null),
    wasOpen = useRef(false);
  useEffect(() => {
    if (open) confirm.current?.focus();
    else if (wasOpen.current && document.activeElement === document.body)
      trigger.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return { trigger, confirm };
}
