"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { useBandejaCounts } from "@/components/bandeja/count-badge";
import { Button } from "@/components/ui/button";
import { browserClient } from "@/lib/supabase/browser";
import {
  LIVE_BANNER_MINUTES,
  parseNoticeList,
  latestLiveMessage,
  type AssignmentNotice,
} from "@/lib/notifications/model";
// Live messages from the console reach assigned people over any screen of the
// app while it is open. Reads only the signed-in member's own notices (RLS).
export function LiveMessageBanner() {
  const [notice, setNotice] = useState<AssignmentNotice | null>(null);
  const [failed, setFailed] = useState(false);
  const pathname = usePathname();
  const unread = useBandejaCounts(pathname)?.unread;
  const shown = notice?.id;
  // COMP-5: after «Entendido» the next waiting message is loaded (without it, it
  // would only appear on the next INSERT).
  const reload = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    let active = true;
    let channel: RealtimeChannel | null = null;
    let client: ReturnType<typeof browserClient>;
    // Without Supabase configured (public demo) there is nothing to show.
    try {
      client = browserClient();
    } catch {
      return;
    }
    async function load() {
      const since = new Date(
        Date.now() - LIVE_BANNER_MINUTES * 60000,
      ).toISOString();
      const { data } = await client
        .from("assignment_notifications")
        .select(
          "id,kind,assignment_id,meeting_id,payload_json,created_at,read_at",
        )
        .eq("kind", "live_message")
        .is("read_at", null)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(5);
      const notices = parseNoticeList(data);
      const meetings = [...new Set(notices.map((n) => n.meeting_id))].filter(
        (id): id is string => !!id,
      );
      // A message of a meeting that already closed has nothing left to ask for.
      // If that cannot be read, it shows as before.
      const closed = meetings.length
        ? await client
            .from("meeting_live_state")
            .select("meeting_id")
            .eq("status", "finished")
            .in("meeting_id", meetings)
        : null;
      const over = new Set((closed?.data ?? []).map((r) => r.meeting_id));
      if (active)
        setNotice(
          latestLiveMessage(
            notices.filter((n) => !over.has(n.meeting_id)),
            Date.now(),
          ),
        );
    }
    reload.current = load;
    async function connect() {
      const { data } = await client.auth.getSession();
      if (!active || !data.session) return;
      await load();
      await client.realtime.setAuth(data.session.access_token);
      if (!active) return;
      channel = client
        .channel(`live-messages:${data.session.user.id}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "assignment_notifications",
            filter: `user_id=eq.${data.session.user.id}`,
          },
          () => void load(),
        )
        .subscribe();
    }
    void connect().catch(() => {});
    return () => {
      active = false;
      if (channel) void client.removeChannel(channel);
    };
  }, []);
  // The shell stays mounted between screens: look again on each one.
  useEffect(() => {
    void reload.current().catch(() => {});
  }, [pathname]);
  // «Marcar avisos leídos» stays on the same path: the unread number changes.
  useEffect(() => {
    if (shown) void reload.current().catch(() => {});
  }, [unread, shown]);
  if (!notice) return null;
  async function acknowledge() {
    const current = notice!;
    setFailed(false);
    setNotice(null);
    // COMP-5: if the mark did not save (no connection), the message comes back
    // with a note instead of silently reappearing later.
    const saved = await browserClient()
      .from("assignment_notifications")
      .update({ read_at: new Date().toISOString() })
      .eq("id", current.id)
      .then(
        ({ error }) => !error,
        () => false,
      );
    if (!saved) {
      setNotice(current);
      setFailed(true);
      return;
    }
    await reload.current().catch(() => {});
  }
  const p = notice.payload_json;
  return (
    <section className="live-message-banner" role="alert">
      <p className="live-message-banner-meta">
        Mensaje en vivo · para {p.audience ?? "tu equipo"} · {p.title}
      </p>
      <p className="live-message-banner-text">{p.message}</p>
      {failed && (
        <p className="live-message-banner-meta" role="status">
          No se pudo marcar como leído. Revisá tu conexión y tocá «Entendido» de
          nuevo.
        </p>
      )}
      <div className="live-message-banner-actions">
        <Button onClick={() => void acknowledge()}>Entendido</Button>
        <Button asChild variant="outline">
          <Link href={`/en-vivo/${notice.meeting_id}`}>Ver en vivo</Link>
        </Button>
      </div>
    </section>
  );
}
