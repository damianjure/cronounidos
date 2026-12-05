"use client";

import { useEffect } from "react";

/**
 * Takes one-time result markers out of the address, so reloading does not say
 * again that something was saved. The notice already on screen stays.
 */
export function DropFlags({
  names,
  keep = {},
}: {
  names: string[];
  keep?: Record<string, string>;
}) {
  const key = JSON.stringify([names, keep]);
  useEffect(() => {
    const [drop, add] = JSON.parse(key) as [string[], Record<string, string>];
    const url = new URL(window.location.href);
    if (!drop.some((name) => url.searchParams.has(name))) return;
    for (const name of drop) url.searchParams.delete(name);
    for (const [name, value] of Object.entries(add))
      url.searchParams.set(name, value);
    window.history.replaceState(
      window.history.state,
      "",
      `${url.pathname}${url.search}${url.hash}`,
    );
  }, [key]);
  return null;
}
