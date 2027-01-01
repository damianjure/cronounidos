"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { followKey, type FollowSource } from "@/lib/live/follow-source";
import { liveSnapshot, type LiveSnapshot } from "@/lib/live/model";
import { newestOnly } from "@/lib/live/newest-only";
import { readLiveState } from "@/lib/live/read-state";
import { browserClient } from "@/lib/supabase/browser";

// Same cadence as the console (live-console.tsx): polling is only a safety
// net, slower when Realtime is healthy; changes are spread with a jitter so
// every follower does not read at once.
const POLL_MS = 10000;
const POLL_WITH_REALTIME_MS = 45000;
const REALTIME_JITTER_MS = 2500;
const BROADCAST_JITTER_MS = 400;
// A personal note or a song can change without touching the live state.
const PAGE_MS = 5 * 60_000;

// Follows the live by reading its state straight from Supabase (RPC under RLS),
// like the console: many phones behind one church Wi-Fi asking Vercel for the
// whole page on every change can trip its automatic mitigation. The page is
// asked for again only when something it read on the server changed
// (`followKey`), when the live cannot be read, and every few minutes.
export function useLiveFollowRefresh(
  meetingId: string,
  active: boolean,
  source: FollowSource | null,
): LiveSnapshot | null {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  // The channels stay open when the page brings a new source.
  const current = useRef(source);
  useEffect(() => {
    current.current = source;
  }, [source]);
  useEffect(() => {
    if (!active) return;
    let mounted = true;
    let realtimeOk = false;
    let lastRead = Date.now();
    let lastPage = Date.now();
    let lastFocus = 0;
    let asked: { key: string; at: number } | null = null;
    const reads = newestOnly();
    let client: ReturnType<typeof browserClient>;
    try {
      client = browserClient();
    } catch {
      return;
    }
    const channels: RealtimeChannel[] = [];
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const askPage = () => {
      lastPage = Date.now();
      router.refresh();
    };
    const read = async () => {
      const isCurrent = reads.start();
      const { data, error } = await readLiveState(client, meetingId);
      if (!mounted || !isCurrent()) return;
      // Without a code it never reached the database: keep what is shown.
      if (error && !error.code) return;
      const parsed = liveSnapshot.safeParse(data);
      const from = current.current;
      // The page says why the live cannot be read, or reads it at last.
      if (error || !parsed.success || !from) return askPage();
      setSnapshot(parsed.data);
      const key = followKey(parsed.data, from.mine);
      if (key === from.key) return;
      // The page is already on its way with this same change.
      if (asked?.key === key && Date.now() - asked.at < POLL_MS) return;
      asked = { key, at: Date.now() };
      askPage();
    };
    const refresh = () => {
      if (!mounted) return;
      lastRead = Date.now();
      if (Date.now() - lastPage >= PAGE_MS) askPage();
      else void read().catch(() => {});
    };
    const soon = (ms: number) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        refresh();
      }, Math.random() * ms);
      timers.add(timer);
    };
    const poll = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const every = realtimeOk ? POLL_WITH_REALTIME_MS : POLL_MS;
      if (Date.now() - lastRead >= every - 500) refresh();
    }, POLL_MS);
    const focus = () => {
      if (document.visibilityState !== "visible") return;
      // Returning fires `focus` and `visibilitychange`: one read is enough.
      if (Date.now() - lastFocus < 500) return;
      lastFocus = Date.now();
      refresh();
    };
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    async function connect() {
      const { data } = await client.auth.getSession();
      if (!mounted || !data.session) return;
      await client.realtime.setAuth(data.session.access_token);
      if (!mounted) return;
      channels.push(
        client
          .channel(`meeting-follow-pg:${meetingId}`, {
            config: { postgres_changes_options: { wait: true } },
          })
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "meeting_live_state",
              filter: `meeting_id=eq.${meetingId}`,
            },
            () => soon(REALTIME_JITTER_MS),
          )
          .subscribe((status) => {
            realtimeOk = status === "SUBSCRIBED";
          }),
        client
          .channel(`meeting-live:${meetingId}`, { config: { private: true } })
          .on("broadcast", { event: "live_state" }, () =>
            soon(BROADCAST_JITTER_MS),
          )
          .on("broadcast", { event: "live_control" }, () =>
            soon(BROADCAST_JITTER_MS),
          )
          .subscribe(),
      );
    }
    void connect().catch(() => {});
    return () => {
      mounted = false;
      clearInterval(poll);
      timers.forEach(clearTimeout);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
      channels.forEach((channel) => void client.removeChannel(channel));
    };
  }, [meetingId, active, router]);
  return snapshot;
}
