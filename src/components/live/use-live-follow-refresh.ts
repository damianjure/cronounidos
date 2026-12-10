"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { browserClient } from "@/lib/supabase/browser";

// Same cadence as the console (live-console.tsx): polling is only a safety
// net, slower when Realtime is healthy; changes are spread with a jitter so
// every follower does not read at once.
const POLL_MS = 10000;
const POLL_WITH_REALTIME_MS = 45000;
const REALTIME_JITTER_MS = 2500;
const BROADCAST_JITTER_MS = 400;

// The follow page is rendered on the server: on any live change of the
// meeting it asks Next to render it again. Same channels as the console.
export function useLiveFollowRefresh(meetingId: string, active: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    let mounted = true;
    let realtimeOk = false;
    let lastRead = Date.now();
    let client: ReturnType<typeof browserClient>;
    try {
      client = browserClient();
    } catch {
      return;
    }
    const channels: RealtimeChannel[] = [];
    const timers = new Set<ReturnType<typeof setTimeout>>();
    const refresh = () => {
      if (!mounted) return;
      lastRead = Date.now();
      router.refresh();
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
      if (document.visibilityState === "visible") refresh();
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
}
