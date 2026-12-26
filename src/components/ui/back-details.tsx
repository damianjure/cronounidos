"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  createRetireFirst,
  useBackDismiss,
} from "@/components/ui/use-back-dismiss";

/** A `<details>` the system Back closes, instead of leaving the screen. */
export function BackDetails({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const { retire } = useBackDismiss(open, () => setOpen(false));
  const retireRef = useRef(retire);
  useEffect(() => {
    retireRef.current = retire;
  }, [retire]);
  // A link or a send leaves the screen: without this, a dead step stays behind.
  useEffect(() => {
    if (!open) return;
    const hold = createRetireFirst(
      () => retireRef.current(),
      (target: HTMLElement) => {
        setOpen(false);
        target.click();
      },
    );
    const onClick = (event: MouseEvent) => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey)
        return;
      const target =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>('a[href], [type="submit"]')
          : null;
      if (target) void hold(event, target);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [open]);
  return (
    <details
      className={className}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      {children}
    </details>
  );
}
