"use client";
import { useState } from "react";

/** Reads aloud a change of what is on now. Empty until something changes, so
 *  the same text is not found twice when walking the page. */
export function LiveAnnouncer({ text }: { text: string }) {
  const [seen, setSeen] = useState(text);
  const [said, setSaid] = useState("");
  if (seen !== text) {
    setSeen(text);
    setSaid(text);
  }
  return (
    <p className="visually-hidden" aria-live="polite" data-live-announcer="">
      {said}
    </p>
  );
}
