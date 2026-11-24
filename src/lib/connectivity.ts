"use client";
import { useSyncExternalStore } from "react";
import { appPath } from "@/lib/app-path";

export type Reachability = "reachable" | "unreachable";

/** One failed beat is enough to flag the server; one good beat brings it back.
 *  `navigator.onLine === false` always wins: the phone knows it has no network. */
export function nextReachability(
  _prev: Reachability,
  { ok, onLine }: { ok: boolean; onLine: boolean },
): Reachability {
  if (!onLine) return "unreachable";
  return ok ? "reachable" : "unreachable";
}

const NETWORK_COPY =
  "Sin conexión con el servidor. Probá de nuevo en un momento.";
const GENERIC_COPY =
  "Fue un problema nuestro. Probá de nuevo en unos segundos.";

/** Copy for the error screen. Decided by connectivity state, never by
 *  `error.message` (Next hides it in production builds). */
export function errorCopy({
  reachable,
  onLine,
}: {
  reachable: boolean;
  onLine: boolean;
}) {
  return reachable && onLine ? GENERIC_COPY : NETWORK_COPY;
}

export const STALE_MESSAGE =
  "Respuesta no recibida. Sincronizá antes de reintentar; el mismo pedido es seguro.";

/** The "response not received" notice goes away once a read works again. */
export function clearStale(message: string, syncOk: boolean) {
  return syncOk && message === STALE_MESSAGE ? "" : message;
}

export const HEARTBEAT_PATH = "/api/latido";
const BEAT_EVERY_MS = 10_000;
// 10 s interval + 4 s timeout keeps detection under the 15 s promised.
const BEAT_TIMEOUT_MS = 4_000;

let state: Reachability = "reachable";
const listeners = new Set<() => void>();
let teardown: (() => void) | null = null;

function report(ok: boolean) {
  const next = nextReachability(state, { ok, onLine: navigator.onLine });
  if (next === state) return;
  state = next;
  listeners.forEach((notify) => notify());
}

/** Abort signal for one beat. `AbortSignal.timeout` is missing in older
 *  browsers and WebViews (Safari < 16, Chrome < 103): without a fallback every
 *  beat would throw and the app would read as offline forever. */
export function beatSignal(ms: number): {
  signal: AbortSignal;
  clear: () => void;
} {
  if (typeof AbortSignal.timeout === "function")
    return { signal: AbortSignal.timeout(ms), clear: () => {} };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

async function beat() {
  if (!navigator.onLine) return report(false);
  const { signal, clear } = beatSignal(BEAT_TIMEOUT_MS);
  try {
    const response = await fetch(appPath(HEARTBEAT_PATH), {
      cache: "no-store",
      credentials: "omit",
      signal,
    });
    report(response.status === 204);
  } catch {
    report(false);
  } finally {
    clear();
  }
}

/** Ask the server right now instead of waiting for the next beat («Reintentar
 *  conexión»): same check, same verdict the heartbeat would reach. */
export const recheckConnection = beat;

// One timer for the whole page, however many components consume the state.
function start() {
  const onVisible = () => {
    if (document.visibilityState === "visible") void beat();
  };
  const onOffline = () => report(false);
  const onOnline = () => void beat();
  const timer = window.setInterval(() => {
    if (document.visibilityState === "visible") void beat();
  }, BEAT_EVERY_MS);
  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  document.addEventListener("visibilitychange", onVisible);
  void beat();
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
    document.removeEventListener("visibilitychange", onVisible);
    state = "reachable";
  };
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  teardown ??= start();
  return () => {
    listeners.delete(notify);
    if (listeners.size === 0) {
      teardown?.();
      teardown = null;
    }
  };
}

/** Shared server-reachability state, fed by a ~10 s heartbeat. */
export function useReachability(): Reachability {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => "reachable",
  );
}
