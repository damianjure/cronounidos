"use client";
import { useEffect, useRef } from "react";

// Saving reloads the page at the top; this brings what the save just turned up
// into view. `stamp` changes with every save.
export function RevealOnSave({ stamp }: { stamp: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const section = ref.current?.parentElement;
    if (!section) return;
    // Leave room for the «días guardados» toast, which sits at the top.
    section.style.scrollMarginTop = "11rem";
    section.scrollIntoView({ block: "start" });
  }, [stamp]);
  return <span ref={ref} hidden data-reveal={stamp} />;
}
