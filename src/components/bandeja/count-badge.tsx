"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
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

/** The number or dot to put next to «Bandeja»; it draws nothing when unknown. */
export function BandejaCountBadge() {
  const path = usePathname();
  const [counts, setCounts] = useState<BandejaCounts | null>(null);
  const last = useRef(0);
  useEffect(() => {
    let active = true;
    async function load() {
      if (Date.now() - last.current < COUNT_REUSE_MS) return;
      try {
        const response = await fetch(appPath("/api/bandeja"), {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (!response.ok) throw new Error("unavailable");
        const body = (await response.json()) as Partial<BandejaCounts>;
        last.current = Date.now();
        if (active)
          setCounts({
            pending: typeof body.pending === "number" ? body.pending : null,
            unread: typeof body.unread === "number" ? body.unread : null,
          });
      } catch {
        if (active) setCounts(null);
      }
    }
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    // The screen knows the exact numbers after an answer: it tells the badge.
    const sync = (e: Event) => {
      last.current = Date.now();
      if (active) setCounts((e as CustomEvent<BandejaCounts>).detail);
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(EVENT, sync);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(EVENT, sync);
    };
  }, [path]);
  const state = counts && badgeState(counts);
  if (!state) return null;
  return (
    <span
      className={state.dot ? "notice-dot" : "more-count"}
      role="img"
      aria-label={state.label}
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
