"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";
const event = "crono:notices";
// Reads the unread count straight from Supabase under RLS: only the signed-in
// member's own notices. Hidden for visitors or when the count is unknown.
export function NoticeBell() {
  const path = usePathname();
  const [count, setCount] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const client = browserClient();
        const { data } = await client.auth.getSession();
        if (!data.session) {
          if (active) setCount(null);
          return;
        }
        const result = await client
          .from("assignment_notifications")
          .select("id", { count: "exact", head: true })
          .is("read_at", null);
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
  if (count === null) return null;
  return (
    <Link
      href="/avisos"
      className="notice-bell"
      aria-label={count ? `Avisos: ${count} sin leer` : "Avisos"}
    >
      <Bell size={20} aria-hidden="true" />
      {count > 0 && (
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
