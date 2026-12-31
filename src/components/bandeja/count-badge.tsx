"use client";
import { useEffect, useSyncExternalStore } from "react";
import { appPath } from "@/lib/app-path";

const EVENT = "crono:bandeja";
// The same reuse window as the old bell: navigation and focus arrive in bursts.
const COUNT_REUSE_MS = 30_000;

export type BandejaCounts = { pending: number | null; unread: number | null };

/**
 * What the badge on «Bandeja» shows: the number waiting for an answer, or a dot
 * when only something unread is left. An unknown number (a failed read) shows
 * nothing at all, never a zero.
 */
export function badgeState({ pending, unread }: BandejaCounts) {
  if (pending === null) return null;
  if (pending > 0)
    return {
      dot: false,
      text: pending > 99 ? "99+" : String(pending),
      label: `Bandeja, ${pending} ${pending === 1 ? "espera" : "esperan"} respuesta`,
    };
  if (unread !== null && unread > 0)
    return { dot: true, text: "", label: "Bandeja, hay algo sin leer" };
  return null;
}

// One reading shared by every place that shows it (the bar and the menu).
let shared: BandejaCounts | null = null;
let lastRead = 0;
let subscription: AbortController | null = null;
const listeners = new Set<() => void>();
const publish = (next: BandejaCounts | null) => {
  shared = next;
  for (const listener of listeners) listener();
};

async function read(force = false) {
  const signal = subscription?.signal;
  if (!signal || signal.aborted) return;
  if (!force && Date.now() - lastRead < COUNT_REUSE_MS) return;
  try {
    const response = await fetch(appPath("/api/bandeja"), {
      cache: "no-store",
      credentials: "same-origin",
      signal,
    });
    if (!response.ok) throw new Error("unavailable");
    const body = (await response.json()) as Partial<BandejaCounts>;
    if (signal.aborted) return;
    lastRead = Date.now();
    publish({
      pending: typeof body.pending === "number" ? body.pending : null,
      unread: typeof body.unread === "number" ? body.unread : null,
    });
  } catch {
    if (!signal.aborted) publish(null);
  }
}

const refresh = () => {
  if (document.visibilityState === "visible") void read();
};
// The screen knows the exact numbers after an answer: it tells the badge.
const sync = (e: Event) => {
  lastRead = Date.now();
  publish((e as CustomEvent<BandejaCounts>).detail);
};
// An answer given anywhere (Inicio, a meeting, here) is a form: read again once
// it had time to land, whatever the reuse window says.
const afterAnswer = () => {
  lastRead = 0;
  const signal = subscription?.signal;
  window.setTimeout(() => {
    if (signal && !signal.aborted) void read(true);
  }, 1500);
};
/** Read the number again now: a notice was just opened somewhere else. */
export function readBandejaCountsNow() {
  lastRead = 0;
  void read(true);
}
function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    subscription = new AbortController();
    document.addEventListener("submit", afterAnswer, true);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(EVENT, sync);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      subscription?.abort();
      subscription = null;
      shared = null;
      lastRead = 0;
      document.removeEventListener("submit", afterAnswer, true);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(EVENT, sync);
    }
  };
}

/**
 * What the bar and the menu read to draw the number on «Bandeja». Null while
 * unknown or when a read failed: nothing is drawn, never a zero. A new path
 * asks again, at most once every 30 seconds.
 */
const noSubscription = () => () => {};
const emptyCounts = () => null;

export function useBandejaCounts(
  path: string,
  enabled = true,
): BandejaCounts | null {
  const counts = useSyncExternalStore(
    enabled ? subscribe : noSubscription,
    enabled ? () => shared : emptyCounts,
    emptyCounts,
  );
  useEffect(() => {
    if (enabled) void read();
  }, [path, enabled]);
  return counts;
}

/** The number or dot itself; the link carries the accessible name (`label`). */
export function BandejaBadgeMark({
  state,
}: {
  state: NonNullable<ReturnType<typeof badgeState>>;
}) {
  return (
    <span
      className={`${state.dot ? "notice-dot" : "more-count"} nav-count`}
      aria-hidden="true"
    >
      {state.text}
    </span>
  );
}

/** Rendered by the Bandeja after each load, answers included: no extra read. */
export function BandejaCountSync({ pending, unread }: BandejaCounts) {
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent<BandejaCounts>(EVENT, { detail: { pending, unread } }),
    );
  }, [pending, unread]);
  return null;
}
