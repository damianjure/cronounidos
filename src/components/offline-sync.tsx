"use client";
import { useEffect } from "react";
import { appBasePath, appPath } from "@/lib/app-path";
import { sendClientEvent } from "@/lib/client-beacon";
import { flushQueuedDiagnostics } from "@/lib/diagnostics-queue";
import {
  offlineEpochKey,
  revokeOfflineIdentity,
  readOfflineAuthEpoch,
  offlineGrantIdentity,
  offlineGrantKey,
  readOfflineIdentity,
  snapshotIdentity,
} from "@/lib/offline/identity";
import { idbBackend } from "@/lib/offline/store";
import { syncOffline } from "@/lib/offline/sync";
// Keeps the read-only offline copy of "lo mío", the published program and the
// repertoire up to date while the device is online. Renders nothing.
export function OfflineSync({ userId }: { userId: string }) {
  useEffect(() => {
    if (typeof indexedDB === "undefined") return;
    // An unsupported browser must not publish an uncoordinated private copy.
    if (!navigator.locks?.request) {
      try {
        revokeOfflineIdentity();
      } catch {
        /* The reader remains fail-closed. */
      }
      return;
    }
    const controller = new AbortController();
    const sync = async () => {
      if (!navigator.onLine || document.visibilityState !== "visible") return;
      let epoch: string | null;
      let authEpoch: string | null;
      let grant: string | null;
      try {
        epoch = localStorage.getItem(offlineEpochKey());
        authEpoch = readOfflineAuthEpoch(document.cookie);
        grant = localStorage.getItem(offlineGrantKey());
      } catch {
        return;
      }
      const current = () => {
        try {
          const identity = readOfflineIdentity(document.cookie);
          return (
            localStorage.getItem(offlineEpochKey()) === epoch &&
            readOfflineAuthEpoch(document.cookie) === authEpoch &&
            localStorage.getItem(offlineGrantKey()) === grant &&
            (!identity || identity.startsWith(`${userId}:`))
          );
        } catch {
          return false;
        }
      };
      await syncOffline({
        force: true, // Recheck approval on mount/reconnect/return, even if locally fresh.
        isCurrent: current,
        mayClearRevoked: () =>
          localStorage.getItem(offlineEpochKey()) === epoch &&
          localStorage.getItem(offlineGrantKey()) === grant &&
          readOfflineIdentity(document.cookie) === null,
        authorize: (snapshot) => {
          if (
            !current() ||
            readOfflineIdentity(document.cookie) !== snapshotIdentity(snapshot)
          )
            return false;
          localStorage.setItem(
            offlineGrantKey(),
            offlineGrantIdentity(snapshot, document.cookie),
          );
          return true;
        },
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
    let syncing = false;
    const run = () => {
      if (
        syncing ||
        controller.signal.aborted ||
        !navigator.onLine ||
        document.visibilityState !== "visible"
      )
        return;
      syncing = true;
      // Hold the cross-tab lock across fetch (Set-Cookie), grant and IDB commit.
      // Capture identity only after acquiring it; a queued tab sees the new grant.
      void navigator.locks
        .request(
          `crono-offline-sync:${appBasePath() || "root"}`,
          { signal: controller.signal },
          sync,
        )
        .catch(() => {
          /* Abort/storage failure: never authorize a fallback copy. */
        })
        .finally(() => {
          syncing = false;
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
    const revoke = () => controller.abort();
    const changed = (event: StorageEvent) => {
      if (
        event.key === null ||
        event.key === offlineEpochKey() ||
        (event.key === offlineGrantKey() && event.newValue === null)
      )
        controller.abort();
    };
    window.addEventListener("storage", changed);
    window.addEventListener("crono-offline-revoked", revoke);
    window.addEventListener("online", flush);
    window.addEventListener("online", run);
    document.addEventListener("visibilitychange", run);
    return () => {
      controller.abort();
      window.removeEventListener("storage", changed);
      window.removeEventListener("crono-offline-revoked", revoke);
      window.removeEventListener("online", flush);
      window.removeEventListener("online", run);
      document.removeEventListener("visibilitychange", run);
    };
  }, [userId]);
  return null;
}
