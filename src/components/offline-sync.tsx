"use client";
import { useEffect } from "react";
import { appPath } from "@/lib/app-path";
import { sendClientEvent } from "@/lib/client-beacon";
import { flushQueuedDiagnostics } from "@/lib/diagnostics-queue";
import { idbBackend } from "@/lib/offline/store";
import { syncOffline } from "@/lib/offline/sync";
// Keeps the read-only offline copy of "lo mío", the published program and the
// repertoire up to date while the device is online. Renders nothing.
export function OfflineSync({ userId }: { userId: string }) {
  useEffect(() => {
    if (typeof indexedDB === "undefined") return;
    const controller = new AbortController();
    const run = () => {
      if (!navigator.onLine || document.visibilityState !== "visible") return;
      void syncOffline({
        backend: idbBackend,
        userId,
        signal: controller.signal,
        now: Date.now,
        fetcher: () =>
          fetch(appPath("/api/offline/snapshot"), {
            cache: "no-store",
            signal: controller.signal,
          }),
      });
    };
    const flush = () => {
      if (!navigator.onLine) return;
      try {
        flushQueuedDiagnostics(window.localStorage, sendClientEvent);
      } catch {
        /* storage blocked */
      }
    };
    flush();
    run();
    window.addEventListener("online", flush);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      controller.abort();
      window.removeEventListener("online", flush);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [userId]);
  return null;
}
