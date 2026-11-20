"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Bell } from "lucide-react";
import { loadBrowserClient } from "@/lib/supabase/browser-lazy";
const event = "crono:notices";
// Reads the unread count straight from Supabase under RLS: only the signed-in
// member's own notices. Hidden only for visitors; without a count it shows no badge.
const COUNT_REUSE_MS = 30_000;
export function NoticeBell() {
  const path = usePathname();
  const [count, setCount] = useState<number | null>(null);
  const lastCount = useRef<{ userId: string; at: number } | null>(null);
  // Known as soon as there is a session, so the bell does not vanish while
  // the count loads or when it fails.
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const client = await loadBrowserClient();
        const { data } = await client.auth.getSession();
        if (!data.session) {
          if (active) {
            setSignedIn(false);
            setCount(null);
          }
          return;
        }
        if (active) setSignedIn(true);
        // Navigation and focus arrive in bursts: one count per window is enough.
        const userId = data.session.user.id;
        if (
          lastCount.current?.userId === userId &&
          Date.now() - lastCount.current.at < COUNT_REUSE_MS
        )
          return;
        const result = await client
          .from("assignment_notifications")
          .select("id", { count: "exact", head: true })
          .is("read_at", null);
        if (!result.error && active)
          lastCount.current = { userId, at: Date.now() };
        if (active) setCount(result.error ? null : (result.count ?? 0));
      } catch {
        if (active) setCount(null);
      }
    }
    void load();
    const refresh = () => {
      if (document.visibilityState === "visible") void load();
    };
    const sync = (e: Event) => {
      if (active) setCount((e as CustomEvent<number>).detail);
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener(event, sync);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener(event, sync);
    };
  }, [path]);
  if (!signedIn) return null;
  return (
    <Link
      href="/avisos"
      className="notice-bell"
      aria-label={
        count ? `Notificaciones: ${count} sin leer` : "Notificaciones"
      }
    >
      <Bell size={20} aria-hidden="true" />
      {!!count && count > 0 && (
        <span className="notice-badge" aria-hidden="true">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
// The inbox knows the exact count after an answer or "mark all": it tells the
// bell, since staying on /avisos does not change the pathname.
export function NoticeCountSync({ count }: { count: number }) {
  useEffect(() => {
    window.dispatchEvent(new CustomEvent(event, { detail: count }));
  }, [count]);
  return null;
}
