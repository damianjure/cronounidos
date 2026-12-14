"use client";
import { useEffect } from "react";

/** Tells the browser bar that a screen that is always dark came or went. */
export const FORCE_DARK_EVENT = "crono:force-dark";

/**
 * Marker for screens that are always dark (owner decision 08/12/2026: the live
 * screens). tokens.css applies the dark tokens to any page containing it via
 * `:root:has([data-force-dark])`, so it works on the first paint without a script
 * and leaves the user's saved theme untouched for the other screens.
 */
export function ForceDarkTheme() {
  useEffect(() => {
    const tell = () => {
      window.dispatchEvent(new Event(FORCE_DARK_EVENT));
    };
    tell();
    return tell;
  }, []);
  return <span hidden data-force-dark="" />;
}
