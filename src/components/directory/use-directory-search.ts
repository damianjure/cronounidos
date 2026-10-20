"use client";
import { useSyncExternalStore, useCallback } from "react";
const prefix = "crono:directory:";
const fallback = new Map<string, string>();
const changed = "crono-directory-search";
const server = () => "";
function subscribe(notify: () => void) {
  window.addEventListener(changed, notify);
  window.addEventListener("storage", notify);
  return () => {
    window.removeEventListener(changed, notify);
    window.removeEventListener("storage", notify);
  };
}
// Names never enter URLs. Per-tab storage is isolated by organization and view.
export function useDirectorySearch(scope: string, view: string) {
  const key = `${prefix}${scope}:${view}`;
  const read = useCallback(() => {
    try {
      return sessionStorage.getItem(key) ?? fallback.get(key) ?? "";
    } catch {
      return fallback.get(key) ?? "";
    }
  }, [key]);
  const query = useSyncExternalStore(subscribe, read, server);
  const setQuery = (value: string) => {
    const bounded = value.slice(0, 100);
    fallback.set(key, bounded);
    try {
      if (bounded) sessionStorage.setItem(key, bounded);
      else sessionStorage.removeItem(key);
    } catch {
      /* Ephemeral state still works if storage is unavailable. */
    }
    window.dispatchEvent(new Event(changed));
  };
  return [query, setQuery] as const;
}
export function clearDirectorySearch() {
  fallback.clear();
  // Do not clear another application's storage or the user's theme preference.
  for (let i = sessionStorage.length - 1; i >= 0; i--) {
    const key = sessionStorage.key(i);
    if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
  }
  window.dispatchEvent(new Event(changed));
}
