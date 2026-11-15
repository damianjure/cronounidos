"use client";
import { useEffect, useState } from "react";
// Keeps the operator's screen on while a meeting runs. The browser releases
// the lock whenever the page is hidden, so it is re-acquired on return.
// Unsupported browsers or a denied request simply report `false`.
export function useWakeLock(enabled: boolean) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!enabled || !("wakeLock" in navigator)) return;
    let sentinel: WakeLockSentinel | null = null;
    let active = true;
    // A second visibilitychange while the first request is pending must not
    // open a second lock (the first would leak).
    let requesting = false;
    const acquire = async () => {
      if (sentinel || requesting || document.visibilityState !== "visible")
        return;
      requesting = true;
      try {
        const lock = await navigator.wakeLock.request("screen");
        if (!active) {
          void lock.release();
          return;
        }
        sentinel = lock;
        setHeld(true);
        lock.addEventListener("release", () => {
          sentinel = null;
          if (active) setHeld(false);
        });
      } catch {
        if (active) setHeld(false);
      } finally {
        requesting = false;
      }
    };
    void acquire();
    document.addEventListener("visibilitychange", acquire);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", acquire);
      void sentinel?.release();
      sentinel = null;
      setHeld(false);
    };
  }, [enabled]);
  return held;
}
