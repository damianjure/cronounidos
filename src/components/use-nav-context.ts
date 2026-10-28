"use client";
import { useEffect, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { loadNavContext } from "@/lib/nav-context";
import type { NavContext } from "@/lib/nav";

const key = "crono:nav-context";
// Last known roles, so the menu does not jump on reload or offline. Display
// only: every page still checks access on the server.
const remembered = (): NavContext | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as NavContext) : null;
  } catch {
    return null;
  }
};

export function useNavContext(path: string): NavContext | null {
  const [context, setContext] = useState<NavContext | null>(null);
  useEffect(() => {
    let active = true;
    (async () => {
      // Same tick as the first paint of the cached value, outside the effect body.
      await Promise.resolve();
      if (active) setContext((current) => current ?? remembered());
      try {
        const client = browserClient();
        const { data } = await client.auth.getSession();
        if (!data.session) {
          localStorage.removeItem(key);
          if (active) setContext(null);
          return;
        }
        const next = await loadNavContext(client);
        if (!active || !next) return;
        setContext(next);
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* offline or unconfigured: keep what we have */
      }
    })();
    return () => {
      active = false;
    };
  }, [path]);
  return context;
}
