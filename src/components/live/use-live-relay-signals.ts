"use client";
// The two relay loops of the live console: who controls sends a life signal,
// and who only watches asks for the relay, to learn of a cut without waiting
// for the general read.
import { useEffect, type RefObject } from "react";
import { browserClient } from "@/lib/supabase/browser";
import {
  liveRelay,
  LIVE_HEARTBEAT_MS,
  type LiveControl,
  type LiveRelay,
  type LiveSnapshot,
} from "@/lib/live/model";
import { startHeartbeat } from "@/lib/live/relay";

export function useLiveRelaySignals({
  meetingId,
  snapshot,
  control,
  applyRelay,
  mounted,
  supabase,
}: {
  meetingId: string;
  snapshot: LiveSnapshot | null;
  control: LiveControl | null;
  applyRelay: (next: LiveRelay) => void;
  mounted: RefObject<boolean>;
  supabase: RefObject<ReturnType<typeof browserClient> | null>;
}) {
  const running = snapshot?.status === "running";
  const iControl = Boolean(control?.isMe);
  const canOperate = Boolean(snapshot?.canOperate);
  // Señal de vida: solo la consola que controla, mientras el vivo corre.
  useEffect(() => {
    if (!running || !iControl || !canOperate) return;
    return startHeartbeat({
      intervalMs: LIVE_HEARTBEAT_MS,
      canSend: () => navigator.onLine,
      send: async () => {
        const { data, error } = await (supabase.current ??=
          browserClient()).rpc("live_heartbeat", {
          p_meeting: meetingId,
        });
        if (error) throw new Error(error.code ?? "network");
        const parsed = liveRelay.safeParse(data);
        return parsed.success ? parsed.data : null;
      },
      onResult: (next) => {
        if (mounted.current) applyRelay(next);
      },
    });
  }, [running, iControl, canOperate, meetingId, applyRelay, mounted, supabase]);
  // Quien no controla mira el estado cada pocos segundos para enterarse del
  // corte sin esperar a la consulta general.
  useEffect(() => {
    if (!running || iControl || !canOperate) return;
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const { data, error } = await (supabase.current ??=
          browserClient()).rpc("get_live_relay", {
          p_meeting: meetingId,
        });
        const parsed = error ? null : liveRelay.safeParse(data);
        if (parsed?.success && mounted.current) applyRelay(parsed.data);
      } catch {
        // La consulta general ya maneja la falta de red.
      }
    }, LIVE_HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [running, iControl, canOperate, meetingId, applyRelay, mounted, supabase]);
}
