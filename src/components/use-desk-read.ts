"use client";
import { useEffect, useState } from "react";
import { appPath } from "@/lib/app-path";

/**
 * A read only a computer needs: `null` while it loads (or with no path), so a
 * phone never asks for it. Pass null as the path unless `useWide()`.
 */
export function useDeskRead<T>(path: string | null) {
  const [read, setRead] = useState<{ path: string; data: T | "failed" }>();
  useEffect(() => {
    if (!path) return;
    const stop = new AbortController();
    const keep = (data: T | "failed") => {
      if (!stop.signal.aborted) setRead({ path, data });
    };
    fetch(appPath(path), { signal: stop.signal })
      .then(async (r) => keep(r.ok ? ((await r.json()) as T) : "failed"))
      .catch(() => keep("failed"));
    return () => stop.abort();
  }, [path]);
  return read && read.path === path ? read.data : null;
}
