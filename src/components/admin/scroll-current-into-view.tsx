"use client";

import { useEffect, useRef } from "react";

// Renders nothing: on mount it scrolls the current tab of its parent row to the
// centre, so a tab hidden off-screen on a phone is still visible.
export function ScrollCurrentIntoView() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const row = ref.current?.parentElement;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !current) return;
    row.scrollLeft = Math.max(
      0,
      current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2,
    );
  }, []);
  return <span ref={ref} hidden />;
}
