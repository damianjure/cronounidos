"use client";
import { useFocusIfLost } from "@/components/use-keep-focus";

/** The result of an action that reloaded the page: read aloud, and where the
 *  keyboard goes on when the button that was used is no longer there. */
export function StatusNotice({ children }: { children: React.ReactNode }) {
  const ref = useFocusIfLost<HTMLParagraphElement>();
  return (
    <p ref={ref} role="status" tabIndex={-1}>
      {children}
    </p>
  );
}
