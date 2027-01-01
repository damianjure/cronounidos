"use client";
// Sincronización de la consola en vivo: lectura del estado (get_live_state),
// reloj basado en la hora del servidor, Realtime con sondeo de respaldo,
// reconexión y diagnósticos del piloto. La consola recibe el estado y las
// funciones que sus acciones necesitan; la UI y los comandos quedan allá.
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { newestOnly } from "@/lib/live/newest-only";
import {
  loadLiveReplacements,
  showsLiveReplacements,
  type LiveReplacementSummary,
} from "@/lib/live/replacements";
import { clearStale, useReachability } from "@/lib/connectivity";
import { browserClient } from "@/lib/supabase/browser";
import {
  liveBroadcastAdvance,
  liveSnapshot,
  type LiveControl,
  type LiveInterruption,
  type LivePendingChanges,
  type LiveRelay,
  type LiveResumeOptions,
  type LiveSnapshot,
} from "@/lib/live/model";
import { sendClientEvent } from "@/lib/client-beacon";
import { driftMs, updateLatencyMs } from "@/lib/live/diagnostics";
import { liveReadFailure } from "@/lib/live/errors";
import { readLiveState } from "@/lib/live/read-state";
import type { LiveResult } from "@/lib/live-actions";
// Reads go straight from the browser to Supabase (RPC under RLS), not through
// Vercel: many devices behind one church Wi-Fi IP polling a Vercel function
// can trip Vercel's automatic bot mitigation mid-meeting. See
// docs/archivo/REVIEW-2026-10-17.md. Commands still use the server action.
const POLL_MS = 10000;
const POLL_WITH_REALTIME_MS = 45000;
const REALTIME_JITTER_MS = 2500;
// Broadcast has no per-subscriber authorization cost, so a short spread is enough.
const BROADCAST_JITTER_MS = 400;

export function useLiveSync(
  initial: LiveSnapshot,
  initialReplacements: LiveReplacementSummary[] | null,
) {
  const [replacementRead, setReplacementRead] = useState({
    rows: initialReplacements ?? [],
    stale: initialReplacements === null,
  });
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(initial);
  const [now, setNow] = useState(Date.parse(initial.serverNow));
  const [message, setMessage] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  // When the last read worked: what an offline screen says it is showing.
  const [lastSyncAt, setLastSyncAt] = useState(() => Date.now());
  const [readOnline, setOnline] = useState(true);
  // The heartbeat notices a dead server in ~10 s; reads alone take 45 s.
  const reachable = useReachability() === "reachable";
  const online = readOnline && reachable;
  const [realtime, setRealtime] = useState(false);
  const [control, setControl] = useState<LiveControl | null>(null);
  // Etapa 10: estado del relevo (señal de vida de quien controla).
  const [relay, setRelay] = useState<LiveRelay | null>(null);
  // null = not read yet or the database predates live_can_take_control: show the button as before.
  const [canTake, setCanTake] = useState<boolean | null>(null);
  const [relayReadAt, setRelayReadAt] = useState(0);
  const [interruption, setInterruption] = useState<LiveInterruption | null>(
    null,
  );
  const [pendingChanges, setPendingChanges] =
    useState<LivePendingChanges | null>(null);
  const [resumeOptions, setResumeOptions] = useState<LiveResumeOptions | null>(
    null,
  );
  const reference = useRef<{ server: number; local: number } | null>(null);
  const latest = useRef(initial);
  const mounted = useRef(true);
  // VIVO-4: only the first server time seeds the clock. Every revalidate brings a
  // new `initial.serverNow`; depending on it re-subscribed Realtime and rewound
  // the clock after each «Siguiente».
  const firstServerNow = useRef(initial.serverNow);
  const lastFocusRead = useRef(0);
  const denied = useRef(false);
  const supabase = useRef<ReturnType<typeof browserClient> | null>(null);
  const realtimeOk = useRef(false);
  const lastRead = useRef(0);
  // Whether the latest read worked: «Reintentar conexión» reports it.
  const lastReadOk = useRef(true);
  // Pilot diagnostics: when this screen lost the network or went to the
  // background, so the next successful read can report how long it took.
  // True while the red banner comes from a failed READ: the next good read
  // clears it (VIVO-8). Action rejections are cleared by the next action.
  const readFailureShown = useRef(false);
  const disconnectedAt = useRef<number | null>(null);
  const resumedAt = useRef<number | null>(null);
  const hiddenAt = useRef<number | null>(null);
  const apply = useCallback((result: LiveResult, started: number) => {
    if (!mounted.current) return;
    if (!result.ok) {
      setMessage(result.message);
      if (result.denied) {
        denied.current = true;
        setAccessDenied(true);
      }
      if (result.denied || result.unavailable) setSnapshot(null);
      return;
    }
    if (denied.current) return;
    const next = result.snapshot;
    if (
      next.version < latest.current.version ||
      (next.version === latest.current.version &&
        Date.parse(next.serverNow) < Date.parse(latest.current.serverNow))
    )
      return;
    const previous = latest.current;
    latest.current = next;
    // Before the start nobody holds the control. That answer says nothing about
    // the live that has just begun: wait for the next read instead of alarming.
    if (previous.status === "ready" && next.status === "running")
      setControl(null);
    setSnapshot(next);
    setLastSyncAt(Date.now());
    const local = performance.now();
    const server = Date.parse(next.serverNow) + (local - started) / 2;
    const drift = driftMs(reference.current, local, server);
    if (drift !== null)
      sendClientEvent("clock_drift", {
        area: "live",
        meetingId: next.meetingId,
        valueMs: drift,
      });
    const update = updateLatencyMs(previous, next, server);
    if (update !== null)
      sendClientEvent("live_update", {
        meetingId: next.meetingId,
        valueMs: update,
      });
    reference.current = { local, server };
    setNow(server);
  }, []);
  const applyRelay = useCallback((next: LiveRelay) => {
    const ref = reference.current;
    setRelayReadAt(ref ? ref.server + performance.now() - ref.local : 0);
    setRelay(next);
    setControl(next);
  }, []);
  const replacementReads = useRef(newestOnly());
  const refreshReplacements = useCallback(async () => {
    const isCurrent = replacementReads.current.start();
    const client = supabase.current;
    const rows =
      client && !denied.current && showsLiveReplacements(latest.current.status)
        ? await loadLiveReplacements(client, initial.meetingId).catch(
            () => null,
          )
        : [];
    if (mounted.current && isCurrent() && !denied.current)
      setReplacementRead((previous) =>
        rows === null ? { ...previous, stale: true } : { rows, stale: false },
      );
  }, [initial.meetingId]);
  const reads = useRef(newestOnly());
  const refresh = useCallback(async () => {
    if (!navigator.onLine) return;
    const started = performance.now();
    const isCurrent = reads.current.start();
    try {
      lastRead.current = Date.now();
      // One round trip: the snapshot and everything that goes with it
      // (get_live_state), instead of up to seven reads in a row per device.
      const { data, error, parts } = await readLiveState(
        (supabase.current ??= browserClient()),
        initial.meetingId,
      );
      // supabase-js reports transport failures as errors without a PostgREST
      // code: treat them like a thrown network error (offline handling below).
      if (error && !error.code) throw new Error("network");
      const parsed = error ? null : liveSnapshot.safeParse(data);
      const failure = error ? liveReadFailure(error) : null;
      const result: LiveResult =
        parsed && parsed.success
          ? { ok: true, snapshot: parsed.data }
          : {
              ok: false,
              ...(failure ?? {
                message:
                  "No se pudo sincronizar la reunión. Revisá la conexión y reintentá. Si sigue, avisá a Admin.",
                denied: false,
                unavailable: false,
              }),
            };
      if (!isCurrent()) return;
      lastReadOk.current = result.ok;
      apply(result, started);
      if (result.ok) void refreshReplacements();
      if (!result.ok) readFailureShown.current = true;
      else if (mounted.current) {
        if (readFailureShown.current) {
          readFailureShown.current = false;
          setMessage("");
        } else setMessage((current) => clearStale(current, true));
      }
      // Each part is null when it does not apply to this status or role, or
      // could not be read (the same conditions the console used to check).
      if (result.ok && parts && mounted.current && isCurrent()) {
        setInterruption(parts.interruption);
        setPendingChanges(parts.pendingChanges);
        setResumeOptions(parts.resumeOptions);
        if (parts.relay) applyRelay(parts.relay);
        else if (parts.control) setControl(parts.control);
        // T4-c: the same rule take_live_control applies, so the button is not
        // offered to someone the server will refuse.
        setCanTake(parts.canTake);
      }
      if (result.ok) {
        if (disconnectedAt.current !== null) {
          sendClientEvent("live_reconnect", {
            meetingId: initial.meetingId,
            valueMs: Math.round(performance.now() - disconnectedAt.current),
          });
          disconnectedAt.current = null;
        }
        if (resumedAt.current !== null) {
          sendClientEvent("live_resume", {
            meetingId: initial.meetingId,
            valueMs: Math.round(performance.now() - resumedAt.current),
          });
          resumedAt.current = null;
        }
      }
      // A successful read may arrive after the browser emitted `offline`.
      // Keep the latest connectivity state instead of reviving stale controls.
      if (result.ok && mounted.current) setOnline(navigator.onLine);
    } catch {
      lastReadOk.current = false;
      disconnectedAt.current ??= performance.now();
      if (mounted.current && isCurrent()) {
        setOnline(false);
        readFailureShown.current = true;
        setMessage("No se pudo sincronizar. Ves lo último que cargó.");
      }
    }
  }, [apply, applyRelay, initial.meetingId, refreshReplacements]);
  const wasReachable = useRef(reachable);
  useEffect(() => {
    // Back from "unreachable": read now instead of waiting for the next poll.
    if (reachable && !wasReachable.current) void refresh();
    wasReachable.current = reachable;
  }, [reachable, refresh]);
  useEffect(() => {
    mounted.current = true;
    // This run's own flag: `mounted` is shared, so a run cleaned up while
    // `connect()` awaited would see the next run's `true` and open channels
    // nobody closes (the effect reruns on a new meeting and on a new `refresh`).
    let active = true;
    // The jittered reads, so cleanup can cancel the ones still waiting.
    const jitters = new Set<ReturnType<typeof setTimeout>>();
    const later = (ms: number) => {
      const timer = setTimeout(() => {
        jitters.delete(timer);
        if (active) void refresh();
      }, ms);
      jitters.add(timer);
    };
    reference.current ??= {
      server: Date.parse(firstServerNow.current),
      local: performance.now(),
    };
    const initialize = setTimeout(() => {
      setOnline(navigator.onLine);
      void refresh();
    }, 0);
    const tick = setInterval(() => {
      const ref = reference.current;
      if (ref) setNow(ref.server + performance.now() - ref.local);
    }, 1000);
    const poll = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      // With Realtime healthy, polling is only a safety net.
      const every = realtimeOk.current ? POLL_WITH_REALTIME_MS : POLL_MS;
      if (Date.now() - lastRead.current >= every - 500) void refresh();
      // Replacement proposals and answers do not always change live state.
      else if (navigator.onLine) void refreshReplacements();
    }, POLL_MS);
    const reconnect = () => {
      setOnline(navigator.onLine);
      if (navigator.onLine) void refresh();
      else disconnectedAt.current ??= performance.now();
    };
    const focus = () => {
      if (document.visibilityState === "hidden") {
        hiddenAt.current ??= performance.now();
        return;
      }
      // Only a real background stay (phone locked, app switched) counts.
      if (
        hiddenAt.current !== null &&
        performance.now() - hiddenAt.current >= 2000
      )
        resumedAt.current = performance.now();
      hiddenAt.current = null;
      // VIVO-11: returning to the tab fires `focus` and `visibilitychange`
      // together; one read is enough.
      if (Date.now() - lastFocusRead.current < 500) return;
      lastFocusRead.current = Date.now();
      void refresh();
    };
    window.addEventListener("online", reconnect);
    window.addEventListener("offline", reconnect);
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    const client = (supabase.current ??= browserClient());
    let channel: RealtimeChannel | null = null;
    let broadcast: RealtimeChannel | null = null;
    async function connect() {
      const { data, error } = await client.auth.getSession();
      if (!active) return;
      if (error || !data.session) {
        setRealtime(false);
        return;
      }
      await client.realtime.setAuth(data.session.access_token);
      if (!active) return;
      channel = client
        .channel(`meeting-live-pg:${initial.meetingId}`, {
          config: { postgres_changes_options: { wait: true } },
        })
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "meeting_live_state",
            filter: `meeting_id=eq.${initial.meetingId}`,
          },
          () => {
            // Spread the refetch so every device does not hit at once.
            later(Math.random() * REALTIME_JITTER_MS);
          },
        )
        .on("system", {}, (payload) => {
          if (!mounted.current || payload.extension !== "postgres_changes")
            return;
          realtimeOk.current = payload.status === "ok";
          setRealtime(payload.status === "ok");
          sendClientEvent(
            payload.status === "ok"
              ? "realtime_recovered"
              : "realtime_fallback",
            { area: "live" },
          );
          if (payload.status === "ok") void refresh();
          else
            setMessage(
              "Sin conexión en vivo. La pantalla se actualiza cada 10 s.",
            );
        })
        .subscribe((status) => {
          if (!mounted.current) return;
          // `wait: true` makes the server verify the subscription before
          // confirming, so SUBSCRIBED is proof on its own; the per-change
          // `system` event does not always arrive and must not be required.
          if (status === "SUBSCRIBED") {
            realtimeOk.current = true;
            setRealtime(true);
            return;
          }
          // The join status travels as a token so the stored backlog can tell
          // a refused join from a timed-out one.
          sendClientEvent("realtime_fallback", {
            area: "live",
            name: `join.${status}`,
          });
          realtimeOk.current = false;
          setRealtime(false);
        });
      // Prototype: private Broadcast channel announcing each live transition.
      // Separate from postgres_changes so a missing policy cannot break it,
      // and the polling safety net keeps running either way.
      broadcast = client
        .channel(`meeting-live:${initial.meetingId}`, {
          config: { private: true },
        })
        .on("broadcast", { event: "live_state" }, ({ payload }) => {
          if (!mounted.current) return;
          if (!liveBroadcastAdvance(payload, latest.current)) return;
          later(Math.random() * BROADCAST_JITTER_MS);
        })
        .on("broadcast", { event: "live_control" }, () => {
          if (!mounted.current) return;
          // VIVO-11: spread it like the other broadcasts, so every device does
          // not read at the same instant when control changes hands.
          later(Math.random() * BROADCAST_JITTER_MS);
        })
        .subscribe((status) => {
          if (mounted.current && status === "CHANNEL_ERROR")
            sendClientEvent("realtime_fallback", {
              area: "live-broadcast",
            });
        });
    }
    void connect().catch(() => {
      if (active) setRealtime(false);
    });
    return () => {
      active = false;
      mounted.current = false;
      for (const timer of jitters) clearTimeout(timer);
      clearTimeout(initialize);
      clearInterval(tick);
      clearInterval(poll);
      window.removeEventListener("online", reconnect);
      window.removeEventListener("offline", reconnect);
      window.removeEventListener("focus", focus);
      document.removeEventListener("visibilitychange", focus);
      if (channel) void client.removeChannel(channel);
      if (broadcast) void client.removeChannel(broadcast);
    };
  }, [initial.meetingId, refresh, refreshReplacements]);

  return {
    snapshot,
    now,
    message,
    setMessage,
    accessDenied,
    lastSyncAt,
    online,
    realtime,
    control,
    relay,
    canTake,
    relayReadAt,
    interruption,
    pendingChanges,
    resumeOptions,
    replacements: replacementRead.rows,
    replacementsStale: replacementRead.stale,
    refresh,
    apply,
    applyRelay,
    mounted,
    supabase,
    lastReadOk,
  };
}
