"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * One moment of a team's content; only one of them is open at a time.
 *
 * While the page streams in, the DOM briefly holds two copies of the list. The
 * browser enforces the one-open rule across both and drops `open` from the copy
 * that stays, so the starting state is applied again once mounted.
 */
export function MomentFold({
  startOpen,
  children,
}: {
  startOpen: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (startOpen && ref.current) ref.current.open = true;
  }, [startOpen]);
  return (
    <details ref={ref} className="fold-row" name="team-block" open={startOpen}>
      {children}
    </details>
  );
}
