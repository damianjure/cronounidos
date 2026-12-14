"use client";
import { newestOnly } from "@/lib/live/newest-only";
import {
  loadLiveReplacements,
  showsLiveReplacements,
  type LiveReplacementSummary,
} from "@/lib/live/replacements";
import { LiveReplacements } from "./live-replacements";
import {
  STALE_MESSAGE,
  clearStale,
  recheckConnection,
  useReachability,
} from "@/lib/connectivity";
import { TakeControl } from "@/components/live/take-control";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Eye, LogOut, Monitor } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";
import { AccessDenied } from "@/components/access-denied";
import { timeLabel } from "@/lib/date-label";
import { browserClient } from "@/lib/supabase/browser";
import {
  timerStatus,
  durationLabel,
  liveSnapshot,
  liveInterruption,
  livePendingChanges,
  liveResumeOptions,
  liveFocus,
  liveTiming,
  minutesLabel,
  blockPeople,
  peopleSummary,
  type LiveInterruption,
  type LivePendingChanges,
  type LiveResumeOptions,
  type LiveSnapshot,
} from "@/lib/live/model";
import {
  rhythmLabel,
  songLeadLabel,
  stageOffsetLabel,
  stageRhythmState,
  timerCaption,
  startOffsetLabel,
  closingOffsetLabel,
  substituteCandidates,
  otherDayStartWarning,
} from "@/lib/live/presentation";
import { freeTimeLabel, guestLabel, resourceHref } from "@/lib/agenda/model";
import {
  canActAsController,
  liveBroadcastAdvance,
  liveControl,
  liveRelay,
  LIVE_HEARTBEAT_MS,
  type LiveControl,
  type LiveRelay,
} from "@/lib/live/model";
import { relayNotice, secondsLeftNow, startHeartbeat } from "@/lib/live/relay";
import { interruptionView } from "@/lib/live/interruption";
import { pendingChangesView } from "@/lib/live/pending-changes";
import { LyricsUpdatedSignal } from "@/components/live/lyrics-updated-signal";
import { sendClientEvent } from "@/lib/client-beacon";
import { driftMs, updateLatencyMs } from "@/lib/live/diagnostics";
import { liveReadFailure } from "@/lib/live/errors";
import { runLiveAction } from "@/lib/live/run-action";
import { nextStep, partIndicator, runningPart } from "@/lib/program/parts";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { StageControls } from "./stage-controls";
import { StageMessage } from "./stage-message";
import { InterruptionPanel } from "./interruption-panel";
import { LiveMessageComposer } from "./live-message-composer";
import { LiveActionsMenu } from "./live-actions-menu";
import { LiveDialog } from "./live-dialog";
import { LiveCloseConfirm } from "./live-close-confirm";
import { useBlockSongs } from "./use-block-songs";
import { useWorshipSongs } from "./use-worship-songs";
import { closeWarning, liveMenu, type LiveMenuAction } from "@/lib/live/menu";
import { stageNextNote } from "@/lib/live/stage-note";
import { responsibleNames } from "@/lib/live/songs";
import { useWakeLock } from "./use-wake-lock";
import {
  applyLiveChanges,
  closeInterruptedLive,
  dismissControlLoss,
  controlLive,
  handOverLive,
  answerLiveHandover,
  interruptLive,
  operateLive,
  readLiveCandidates,
  readSubstituteCandidates,
  resumeLive,
  setLiveSubstitute,
  type LiveCandidate,
  type LiveResult,
} from "@/lib/live-actions";
// Reads go straight from the browser to Supabase (RPC under RLS), not through
// Vercel: many devices behind one church Wi-Fi IP polling a Vercel function
// can trip Vercel's automatic bot mitigation mid-meeting. See
// docs/archivo/REVIEW-2026-10-17.md. Commands still use the server action.
const POLL_MS = 10000;
const POLL_WITH_REALTIME_MS = 45000;
const REALTIME_JITTER_MS = 2500;
// Broadcast has no per-subscriber authorization cost, so a short spread is enough.
const BROADCAST_JITTER_MS = 400;
type Command = "start" | "next" | "next_part" | "finish_block" | "close";
export function LiveConsole({
  initial,
  initialReplacements = [],
  answersHref = `/cronograma/${initial.meetingId}/personas`,
}: {
  initial: LiveSnapshot;
  initialReplacements?: LiveReplacementSummary[];
  answersHref?: string;
}) {
  const [replacements, setReplacements] = useState(initialReplacements);
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(initial);
  const [now, setNow] = useState(Date.parse(initial.serverNow));
  const [message, setMessage] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);
  const [pending, setPending] = useState(false);
  // When the last read worked: what an offline screen says it is showing.
  const [lastSyncAt, setLastSyncAt] = useState(() => Date.now());
  const [retrying, setRetrying] = useState(false);
  const [retryNote, setRetryNote] = useState("");
  const [readOnline, setOnline] = useState(true);
  // The heartbeat notices a dead server in ~10 s; reads alone take 45 s.
  const reachable = useReachability() === "reachable";
  const online = readOnline && reachable;
  const [realtime, setRealtime] = useState(false);
  // Remounts the fold's confirmation box each time the fold is closed.
  const [closeFoldRound, setCloseFoldRound] = useState(0);
  const [confirmStart, setConfirmStart] = useState(false);
  const [stage, setStage] = useState(false);
  const mobileLayout = useMobileLayout();
  const [control, setControl] = useState<LiveControl | null>(null);
  // Producción or Admin accounts that can receive control (A25).
  // Two lists, two rules (VIVO-1): who can be substitute is not who can take a
  // hand-over. Each reloads every time its selector opens (never cached for
  // good) and says why when it cannot load.
  const [candidates, setCandidates] = useState<LiveCandidate[]>([]);
  const [substitutes, setSubstitutes] = useState<LiveCandidate[]>([]);
  const [candidateError, setCandidateError] = useState("");
  const loadCandidates = (
    read: typeof readLiveCandidates,
    set: (list: LiveCandidate[]) => void,
  ) =>
    void read(initial.meetingId).then((result) => {
      setCandidateError(result.ok ? "" : result.message);
      if (result.ok) set(result.candidates);
    });
  const [confirmTake, setConfirmTake] = useState(false);
  // Refusal of «Tomar el control», shown next to the button (VIVO-2).
  const [controlError, setControlError] = useState<string | null>(null);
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
  const [resumeChoice, setResumeChoice] = useState("");
  const [resumeMinutes, setResumeMinutes] = useState("");
  const [closeDayAck, setCloseDayAck] = useState(false);
  const [interruptChoice, setInterruptChoice] = useState<
    "finish" | "interrupt"
  >("interrupt");
  // Dialog opened from the ⋮ menu (one at a time).
  const [dialog, setDialog] = useState<
    "message" | "note" | "handover" | "interrupt" | "close" | null
  >(null);
  const stageDialog = useRef<HTMLDialogElement>(null);
  const stageTrigger = useRef<HTMLButtonElement>(null);
  const screenAwake = useWakeLock(snapshot?.status === "running");
  const reference = useRef<{ server: number; local: number } | null>(null);
  const latest = useRef(initial);
  const request = useRef<{
    meetingId: string;
    version: number;
    requestId: string;
    command: Command;
  } | null>(null);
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
        ? await loadLiveReplacements(client, initial.meetingId).catch(() => [])
        : [];
    if (mounted.current && isCurrent() && !denied.current)
      setReplacements(rows);
  }, [initial.meetingId]);
  const reads = useRef(newestOnly());
  const refresh = useCallback(async () => {
    if (!navigator.onLine) return;
    const started = performance.now();
    const isCurrent = reads.current.start();
    try {
      lastRead.current = Date.now();
      const { data, error } = await (supabase.current ??= browserClient()).rpc(
        "get_live_snapshot",
        {
          p_meeting: initial.meetingId,
        },
      );
      // supabase-js reports transport failures as errors without a PostgREST
      // code: treat them like a thrown network error (offline handling below).
      if (error && !error.code) throw new Error("network");
      const parsed = error ? null : liveSnapshot.safeParse(data);
      const failure = error ? liveReadFailure(error.message) : null;
      const result: LiveResult =
        parsed && parsed.success
          ? { ok: true, snapshot: parsed.data }
          : {
              ok: false,
              ...(failure ?? {
                message:
                  "No se pudo sincronizar la reunión. Revisá tu conexión y permisos.",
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
      if (result.ok) {
        if (result.snapshot.status === "running") {
          const asked = await supabase.current!.rpc("get_live_interruption", {
            p_meeting: initial.meetingId,
          });
          const parsedAsk = asked.error
            ? null
            : liveInterruption.safeParse(asked.data);
          if (mounted.current && isCurrent())
            setInterruption(parsedAsk?.data ?? null);
        } else if (mounted.current && isCurrent()) setInterruption(null);
        if (
          result.snapshot.canOperate &&
          (result.snapshot.status === "running" ||
            result.snapshot.status === "interrupted")
        ) {
          const askedChanges = await supabase.current!.rpc(
            "get_live_pending_changes",
            { p_meeting: initial.meetingId },
          );
          const parsedPending = askedChanges.error
            ? null
            : livePendingChanges.safeParse(askedChanges.data);
          if (mounted.current && isCurrent())
            setPendingChanges(parsedPending?.data ?? null);
        } else if (mounted.current && isCurrent()) setPendingChanges(null);
        if (
          result.snapshot.status === "interrupted" &&
          result.snapshot.canLead
        ) {
          const asked = await supabase.current!.rpc("get_live_resume_options", {
            p_meeting: initial.meetingId,
          });
          const parsedOptions = asked.error
            ? null
            : liveResumeOptions.safeParse(asked.data);
          if (mounted.current && isCurrent())
            setResumeOptions(parsedOptions?.data ?? null);
        } else if (mounted.current && isCurrent()) setResumeOptions(null);
        const relayRead = await supabase.current!.rpc("get_live_relay", {
          p_meeting: initial.meetingId,
        });
        const parsedRelay = relayRead.error
          ? null
          : liveRelay.safeParse(relayRead.data);
        if (parsedRelay?.success) {
          if (mounted.current && isCurrent()) applyRelay(parsedRelay.data);
        } else {
          // Database without the relay migration: plain control state.
          const held = await supabase.current!.rpc("get_live_control", {
            p_meeting: initial.meetingId,
          });
          const parsedControl = held.error
            ? null
            : liveControl.safeParse(held.data);
          if (mounted.current && parsedControl?.success)
            setControl(parsedControl.data);
        }
      }
      if (result.ok) {
        if (
          result.snapshot.canOperate &&
          (result.snapshot.status === "running" ||
            result.snapshot.status === "ready")
        ) {
          // T4-c: the same rule take_live_control applies, so the button is not
          // offered to someone the server will refuse.
          const asked = await supabase.current!.rpc("live_can_take_control", {
            p_meeting: initial.meetingId,
          });
          if (mounted.current && isCurrent())
            setCanTake(typeof asked.data === "boolean" ? asked.data : null);
        } else if (mounted.current && isCurrent()) setCanTake(null);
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
        setMessage(
          "No se pudo sincronizar. Se conserva la última lectura; no se encolan operaciones offline.",
        );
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
      if (!mounted.current) return;
      if (error || !data.session) {
        setRealtime(false);
        return;
      }
      await client.realtime.setAuth(data.session.access_token);
      if (!mounted.current) return;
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
            setTimeout(
              () => void refresh(),
              Math.random() * REALTIME_JITTER_MS,
            );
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
              "Realtime no disponible. La consulta periódica sigue activa; podés sincronizar manualmente.",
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
          if (!liveBroadcastAdvance(payload, latest.current.version)) return;
          setTimeout(() => void refresh(), Math.random() * BROADCAST_JITTER_MS);
        })
        .on("broadcast", { event: "live_control" }, () => {
          if (!mounted.current) return;
          // VIVO-11: spread it like the other broadcasts, so every device does
          // not read at the same instant when control changes hands.
          setTimeout(() => void refresh(), Math.random() * BROADCAST_JITTER_MS);
        })
        .subscribe((status) => {
          if (mounted.current && status === "CHANNEL_ERROR")
            sendClientEvent("realtime_fallback", {
              area: "live-broadcast",
            });
        });
    }
    void connect().catch(() => {
      if (mounted.current) setRealtime(false);
    });
    return () => {
      mounted.current = false;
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
  useEffect(() => {
    const dialog = stageDialog.current;
    if (!stage || !dialog || dialog.open) return;
    dialog.showModal();
    // Full screen is a bonus: the modal view already covers the viewport.
    document.documentElement.requestFullscreen?.().catch(() => {});
  }, [stage]);
  function closeStage() {
    setStage(false);
    if (document.fullscreenElement)
      void document.exitFullscreen().catch(() => {});
    stageTrigger.current?.focus();
  }
  // The system Back closes the stage view and stays on the live screen; the
  // exit button pops its own entry. Leaving browser full screen is not a close.
  useBackDismiss(stage, closeStage);
  async function operate(command: Command) {
    if (pending || !snapshot || !navigator.onLine) return;
    setPending(true);
    setMessage("");
    // Keep the exact request after an uncertain network failure: retrying cannot
    // advance twice even if the server committed before the response was lost.
    if (
      !request.current ||
      request.current.command !== command ||
      request.current.version !== snapshot.version
    )
      request.current = {
        meetingId: snapshot.meetingId,
        version: snapshot.version,
        requestId: crypto.randomUUID(),
        command,
      };
    const started = performance.now();
    try {
      const result = await operateLive(request.current);
      apply(result, started);
      if (result.ok)
        sendClientEvent("live_advance", {
          area: command,
          meetingId: snapshot.meetingId,
          valueMs: Math.round(performance.now() - started),
        });
      request.current = null;
      if (!result.ok) await refresh();
    } catch {
      sendClientEvent("live_action_error", {
        area: "transition",
        name: "no_response",
        meetingId: snapshot.meetingId,
      });
      setMessage(STALE_MESSAGE);
      await refresh();
    } finally {
      if (mounted.current) setPending(false);
    }
  }
  // Every live action goes through here: see runLiveAction.
  async function act(
    call: () => Promise<{ ok: true } | { ok: false; message: string }>,
    onOk?: () => void,
  ) {
    setPending(true);
    try {
      const result = await runLiveAction({ call, setMessage, refresh });
      if (result?.ok) onOk?.();
      return result;
    } finally {
      if (mounted.current) setPending(false);
    }
  }
  // «Reintentar conexión»: ask the server again now, without waiting for the
  // next automatic read.
  async function retryConnection() {
    if (retrying) return;
    setRetrying(true);
    setRetryNote("");
    try {
      await recheckConnection();
      await refresh();
      if (!navigator.onLine || !lastReadOk.current)
        setRetryNote(
          "Todavía no hay conexión. Probá de nuevo en unos segundos.",
        );
    } finally {
      if (mounted.current) setRetrying(false);
    }
  }
  async function handOver(userId: string) {
    if (pending || !online || !userId) return;
    await act(() => handOverLive(initial.meetingId, userId));
  }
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
          p_meeting: initial.meetingId,
        });
        if (error) throw new Error(error.code ?? "network");
        const parsed = liveRelay.safeParse(data);
        return parsed.success ? parsed.data : null;
      },
      onResult: (next) => {
        if (mounted.current) applyRelay(next);
      },
    });
  }, [running, iControl, canOperate, initial.meetingId, applyRelay]);
  // Quien no controla mira el estado cada pocos segundos para enterarse del
  // corte sin esperar a la consulta general.
  useEffect(() => {
    if (!running || iControl || !canOperate) return;
    const timer = setInterval(async () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      try {
        const { data, error } = await (supabase.current ??=
          browserClient()).rpc("get_live_relay", {
          p_meeting: initial.meetingId,
        });
        const parsed = error ? null : liveRelay.safeParse(data);
        if (parsed?.success && mounted.current) applyRelay(parsed.data);
      } catch {
        // La consulta general ya maneja la falta de red.
      }
    }, LIVE_HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [running, iControl, canOperate, initial.meetingId, applyRelay]);
  async function chooseSubstitute(userId: string) {
    if (pending || !online) return;
    await act(() => setLiveSubstitute(initial.meetingId, userId || null));
  }
  async function answerHandover(answer: "accept" | "decline") {
    if (pending || !online) return;
    await act(() => answerLiveHandover(initial.meetingId, answer));
  }
  async function changeControl(action: "take" | "release" | "accept") {
    if (pending || !online) return;
    setConfirmTake(false);
    setControlError(null);
    const result = await act(() =>
      controlLive(
        initial.meetingId,
        action,
        action === "take" ? (control?.takenAt ?? null) : undefined,
      ),
    );
    if (result && !result.ok) setControlError(result.message);
  }
  async function interrupt(
    action: "request" | "answer" | "confirm" | "cancel",
    choice?: "finish" | "interrupt" | null,
  ) {
    if (pending || !online) return;
    await act(() => interruptLive(initial.meetingId, action, choice));
  }
  async function applyChanges(includeCurrent: boolean) {
    const revisionId = pendingChanges?.revisionId;
    if (pending || !online || !revisionId) return;
    await act(() =>
      applyLiveChanges(initial.meetingId, revisionId, includeCurrent),
    );
  }
  async function understoodLoss() {
    if (pending || !online) return;
    setPending(true);
    try {
      await dismissControlLoss(initial.meetingId);
      await refresh();
    } finally {
      if (mounted.current) setPending(false);
    }
  }
  async function resume() {
    if (pending || !online || !resumeOptions) return;
    const continuing = resumeOptions.interrupted?.id === resumeChoice;
    const minutes = Number(resumeMinutes);
    await act(
      () =>
        resumeLive(
          initial.meetingId,
          resumeChoice && resumeChoice !== "none" ? resumeChoice : null,
          continuing && resumeMinutes !== "" && minutes > 0
            ? Math.round(minutes * 60)
            : null,
        ),
      () => {
        setResumeChoice("");
        setResumeMinutes("");
      },
    );
  }
  async function closeDay() {
    if (pending || !online || !closeDayAck) return;
    await act(
      () => closeInterruptedLive(initial.meetingId),
      () => setCloseDayAck(false),
    );
  }
  function chooseMenuAction(action: LiveMenuAction) {
    if (action === "sync") void refresh();
    else if (action === "release") void changeControl("release");
    else if (action === "finish_block") void operate("finish_block");
    else if (action === "handover") {
      loadCandidates(readLiveCandidates, setCandidates);
      setDialog("handover");
    } else setDialog(action);
  }
  // Same rule liveFocus uses for «Sigue»: first activity still pending.
  const nextBlockId =
    snapshot && snapshot.status !== "finished"
      ? (snapshot.blocks.find((b) => b.status === "pending")?.id ?? null)
      : null;
  const blockSongs = useBlockSongs(nextBlockId ? [nextBlockId] : []);
  // Alabanza (S9, S11): cuando las canciones del día están en el repertorio
  // compartido de Música, la lectura acotada manda; si no, block_songs como hoy.
  const worshipSongs = useWorshipSongs(
    nextBlockId,
    snapshot?.meetingId ?? null,
  );
  if (!snapshot) {
    if (accessDenied)
      return (
        <AccessDenied
          reason={message || "No tenés permiso para operar esta reunión."}
        />
      );
    return (
      <>
        <h1>Modo en vivo</h1>
        <p role="alert" className="notice">
          Acceso no autorizado o reunión no disponible. No se conserva
          información en pantalla.
        </p>
      </>
    );
  }
  // A Responsable or Admin always can; a confirmed Integrante too (E15 T8).
  const canStartClose = snapshot.canStartClose || snapshot.canLead;
  const timing = liveTiming(snapshot, now);
  const focus = liveFocus(snapshot, timing, now);
  const { active, next } = focus;
  const finished = snapshot.status === "finished";
  const waiting = snapshot.status === "ready";
  const startWarning =
    waiting && canStartClose && confirmStart
      ? otherDayStartWarning(
          snapshot.blocks[0]?.plannedStart,
          now,
          snapshot.timezone,
        )
      : null;
  const allDone =
    snapshot.status === "running" &&
    snapshot.blocks.length > 0 &&
    snapshot.blocks.every((block) => block.status === "finished");
  const clock = (instant: number) => timeLabel(instant, snapshot.timezone);
  const heading = finished
    ? "Reunión cerrada"
    : active
      ? focus.free
        ? freeTimeLabel(active.name)
        : active.name
      : snapshot.status === "ready"
        ? "Lista para iniciar"
        : allDone
          ? canStartClose
            ? "Actividades finalizadas. Falta cerrar la reunión"
            : "Actividades finalizadas. Falta que el Coordinador de reunión o Admin cierre la reunión"
          : "En espera entre actividades";
  const overtime = focus.overtimeSeconds > 0;
  const timerText = overtime
    ? `+${durationLabel(focus.overtimeSeconds)}`
    : durationLabel(focus.remainingSeconds);
  const status = timerStatus(focus);
  const nowTag = focus.free ? "Libre" : "Ahora";
  const rhythm = rhythmLabel(focus);
  // Pasado N min keeps its own text; only the start offset has a short form.
  const stageRhythm =
    rhythm && focus.active && !focus.free && focus.overtimeSeconds <= 0
      ? stageOffsetLabel(focus.active.deviationSeconds)
      : null;
  const progress = active
    ? Math.min(
        100,
        (active.elapsedSeconds / Math.max(1, active.durationSeconds)) * 100,
      )
    : 0;
  const nextName =
    next && (next.kind === "free" ? freeTimeLabel(next.name) : next.name);
  const nextTag = focus.first
    ? "Primera actividad"
    : focus.prepare
      ? "Prepararse"
      : "Sigue";
  const nextWhen =
    next &&
    `${clock(waiting ? Date.parse(next.plannedStart) : next.estimatedStart)}${
      !waiting && focus.delayedSeconds >= 60
        ? ` · demorado ${minutesLabel(focus.delayedSeconds)}`
        : focus.first || !active
          ? ""
          : focus.startsInSeconds < 1
            ? " · ya"
            : ` · en ${minutesLabel(focus.startsInSeconds)}`
    }`;
  const holdsControl = canActAsController(control);
  const operating = snapshot.canOperate && !finished && holdsControl;
  const interrupted = interruptionView(
    interruption,
    snapshot.status,
    snapshot.canLead,
  );
  const changes = pendingChangesView(pendingChanges, snapshot.status);
  const requestInterruption = interrupted.canRequest && (
    <details>
      <summary>Interrumpir jornada</summary>
      <p>
        La jornada se detiene y se avisa a las personas asignadas. Se conservan
        las actividades realizadas y sus tiempos; las que no empezaron quedan
        como no realizadas. Si otra persona controla el vivo, primero se le
        pregunta si la actividad en curso terminó o se interrumpió.
      </p>
      <Button
        variant="outline"
        disabled={pending || !online}
        onClick={() => void interrupt("request")}
      >
        Pedir la interrupción
      </Button>
    </details>
  );
  const watching = snapshot.canOperate && !finished && !holdsControl;
  const lostNotice = relayNotice(
    relay,
    relay && relayReadAt ? now - relayReadAt : 0,
  );
  const menu = liveMenu({
    canLead: snapshot.canLead,
    holdsControl: Boolean(control?.isMe),
    canRequestInterruption: interrupted.canRequest,
    canClose: canStartClose,
    running: snapshot.status === "running",
    allDone,
  });
  const nextSongs = next ? (worshipSongs ?? blockSongs[next.id] ?? []) : [];
  const nextResponsible = next ? responsibleNames(next.people) : [];
  // After «Sigue»: what is still to come, apart and lighter.
  const after = next
    ? timing.blocks.filter((b) => b.status === "pending" && b.id !== next.id)
    : [];
  const notes = [
    active?.liveNote && {
      tag: "Ahora",
      name: active.name,
      text: active.liveNote,
    },
    next?.liveNote && { tag: "Sigue", name: next.name, text: next.liveNote },
  ].filter(Boolean) as { tag: string; name: string; text: string }[];
  const nextAll = next ? blockPeople(next) : [];
  const nextPeople = next && peopleSummary(nextAll);
  const pendingAnswers = snapshot.confirmations
    ? snapshot.confirmations.unavailable + snapshot.confirmations.pending
    : 0;
  const step = nextStep(snapshot);
  const partNow = runningPart(active ?? undefined);
  // With nobody in control an unconfirmed Integrante would see «Finalizar y
  // avanzar» and the server would refuse: canTake=false hides it (T4-c).
  // On a narrow bar the word «Siguiente:» gives way to «»» (CSS only); the
  // accessible name keeps the full text.
  const nextLabel = (name: string) => (
    <span className="live-next-label">
      <span className="live-next-word" aria-hidden="true">
        Siguiente:{" "}
      </span>
      <span className="live-next-mark" aria-hidden="true">
        »{" "}
      </span>
      <span className="live-next-name" aria-hidden="true">
        {name}
      </span>
    </span>
  );
  // The button's own name: an aria-label on the inner span is not reliably read.
  const nextAria =
    step.kind !== "part" && !(focus.free && nextName) && active && nextName
      ? `Siguiente: ${nextName}`
      : undefined;
  const advance = snapshot.canOperate &&
    snapshot.status === "running" &&
    canTake !== false &&
    !allDone && (
      <Button
        aria-label={nextAria}
        disabled={pending || !online || (!active && !next)}
        onClick={() =>
          void operate(step.kind === "part" ? "next_part" : "next")
        }
      >
        {step.kind === "part"
          ? step.label
          : focus.free && nextName
            ? `Empezar ${nextName}`
            : active
              ? nextName
                ? nextLabel(nextName)
                : "Finalizar y avanzar"
              : "Iniciar siguiente actividad"}
      </Button>
    );
  const done = finished
    ? []
    : timing.blocks.filter((b) => b.status === "finished");
  const rest = finished
    ? timing.blocks
    : timing.blocks.filter((b) => b.status !== "finished");
  const row = (b: (typeof timing.blocks)[number]) => {
    const role =
      b.id === active?.id ? "now" : b.id === next?.id ? "next" : undefined;
    return (
      <li
        key={b.id}
        className="live-row"
        data-focus={role}
        aria-current={b.id === snapshot.activeBlockId ? "step" : undefined}
      >
        <h3>
          {b.kind === "free" ? freeTimeLabel(b.name) : b.name}
          {role && (
            <span className="live-tag">
              {role === "now" ? "Ahora" : nextTag}
            </span>
          )}
        </h3>
        <p>
          {b.status === "running"
            ? "En curso"
            : b.status === "finished"
              ? "Finalizada"
              : finished
                ? "No ejecutada"
                : "Pendiente"}
        </p>
        <p>
          Previsto: {clock(Date.parse(b.plannedStart))} —{" "}
          {clock(Date.parse(b.plannedStart) + b.durationSeconds * 1000)}
        </p>
        <dl className="live-facts">
          <dt>Real</dt>
          <dd>
            {b.actualStart
              ? `${clock(Date.parse(b.actualStart))} – ${b.actualEnd ? clock(Date.parse(b.actualEnd)) : "en curso"}`
              : finished
                ? "No ejecutada"
                : "No iniciada"}
          </dd>
          {b.actualStart && (
            <>
              <dt>Duración</dt>
              <dd>{durationLabel(b.elapsedSeconds)}</dd>
              <dt>Inicio respecto al plan</dt>
              <dd>{startOffsetLabel(b.deviationSeconds)}</dd>
            </>
          )}
        </dl>
        {b.status === "pending" && !finished && (
          <p>Inicio estimado: {clock(b.estimatedStart)}</p>
        )}
      </li>
    );
  };
  return (
    <>
      <div className="page-heading live-heading">
        <div>
          <h1>En vivo · {snapshot.title}</h1>
          {!snapshot.canOperate && (
            <p>
              <span className="pill live-readonly">Solo ver</span>
              <span className="visually-hidden">
                Para operar se necesita permiso de operación en vivo.
              </span>
            </p>
          )}
          <div className="live-meta">
            <p className="muted live-clock" data-waiting={waiting || undefined}>
              <time>{timeLabel(now, snapshot.timezone)}</time> ·{" "}
              {finished ? "cerró" : "termina"} {clock(timing.eta)}
            </p>
            <p
              className="live-sync"
              role="status"
              data-state={!online ? "offline" : realtime ? "live" : "polling"}
            >
              <span className="live-sync-dot" aria-hidden="true" />
              {!online
                ? "Sin conexión"
                : realtime
                  ? "En línea"
                  : "Actualización cada 10 s"}
              {screenAwake && (
                <span
                  className="live-awake"
                  role="img"
                  aria-label="Pantalla siempre encendida"
                  title="Pantalla siempre encendida"
                >
                  <Monitor size={14} aria-hidden="true" />
                </span>
              )}
            </p>
          </div>
        </div>
        <div className="editor-toolbar">
          {!finished && (
            <Button
              ref={stageTrigger}
              className="live-stage-open"
              variant="outline"
              onClick={() => setStage(true)}
            >
              <Monitor size={20} aria-hidden="true" />
              <span className="live-stage-open-label">Vista escenario</span>
            </Button>
          )}
          <Link
            className="button button-outline live-toolbar-wide"
            href={`/cronograma/${snapshot.meetingId}/en-vivo`}
          >
            Reunión
          </Link>
          <Link className="button button-outline live-exit" href="/inicio">
            <LogOut size={20} aria-hidden="true" />
            Salir
          </Link>
        </div>
      </div>
      {!online && (
        <section
          className="live-offline"
          role="status"
          aria-label="Sin conexión"
          data-testid="live-offline"
        >
          <p>
            <strong>
              Sin conexión · lo que ves es de las{" "}
              {timeLabel(lastSyncAt, snapshot.timezone)}.
            </strong>{" "}
            {snapshot.canOperate && !finished
              ? "No podés avanzar hasta volver a conectarte."
              : "Se actualiza sola cuando vuelva la conexión."}
          </p>
          <Button
            variant="outline"
            disabled={retrying}
            onClick={() => void retryConnection()}
          >
            {retrying ? "Consultando…" : "Reintentar conexión"}
          </Button>
          {retryNote && <p role="status">{retryNote}</p>}
        </section>
      )}
      {message && online && (
        <p role="alert" className="notice error">
          {message}
        </p>
      )}
      {snapshot.status === "ready" && pendingAnswers > 0 && (
        <p className="live-prestart">
          <span>
            Antes de empezar:{" "}
            {[
              snapshot.confirmations!.unavailable > 0
                ? `${snapshot.confirmations!.unavailable} no disponible${snapshot.confirmations!.unavailable === 1 ? "" : "s"}`
                : null,
              snapshot.confirmations!.pending > 0
                ? `${snapshot.confirmations!.pending} sin responder`
                : null,
            ]
              .filter(Boolean)
              .join(" · ")}
          </span>
          <Link className="button button-outline" href={answersHref}>
            Ver respuestas
          </Link>
        </p>
      )}
      <div className="live-layout">
        <div className="live-primary">
          <div className="live-columns">
            {/* Before the start, the first activity card is the hero: a separate
          «Lista para iniciar» card would only repeat its time. */}
            {!(waiting && next) && (
              <section
                className="panel live-card live-now"
                data-stale={!online || undefined}
                data-active={!!active || undefined}
                data-overtime={overtime || undefined}
                data-free={focus.free || undefined}
                aria-label="Actividad en curso"
              >
                {active && (
                  <div className="live-now-head">
                    <p className="live-tag">{nowTag}</p>
                  </div>
                )}
                <h2>{heading}</h2>
                {allDone && !canStartClose && (
                  <p className="muted" data-testid="live-all-done-note">
                    Lo cierra el Coordinador de reunión o Admin. Pedile a un
                    líder que cierre la reunión.
                  </p>
                )}
                {finished && snapshot.closedAt && (
                  <>
                    <dl className="live-facts">
                      <dt>Cierre real</dt>
                      <dd>{clock(Date.parse(snapshot.closedAt))}</dd>
                      {snapshot.closedBy && (
                        <>
                          <dt>Cerró</dt>
                          <dd>{snapshot.closedBy}</dd>
                        </>
                      )}
                      <dt>Actividades</dt>
                      <dd>
                        {
                          snapshot.blocks.filter(
                            (b) => b.actualStart && b.kind !== "free",
                          ).length
                        }{" "}
                        de{" "}
                        {
                          snapshot.blocks.filter((b) => b.kind !== "free")
                            .length
                        }{" "}
                        ejecutadas
                      </dd>
                      <dt>Cierre respecto al plan</dt>
                      <dd>
                        {closingOffsetLabel(
                          (Date.parse(snapshot.closedAt) -
                            (snapshot.blocks.length
                              ? Math.max(
                                  ...snapshot.blocks.map(
                                    (b) =>
                                      Date.parse(b.plannedStart) +
                                      b.durationSeconds * 1000,
                                  ),
                                )
                              : Date.parse(snapshot.closedAt))) /
                            1000,
                        )}
                      </dd>
                    </dl>
                    <p className="muted">
                      Las solicitudes de feedback se programan a partir de las{" "}
                      {clock(Date.parse(snapshot.closedAt) + 10 * 60 * 1000)}{" "}
                      (10 minutos después del cierre).
                    </p>
                  </>
                )}
                {active && (
                  <>
                    {/* The operator reads what is left, not what has passed;
                        data-long (hours shown) shrinks it to fit one line. */}
                    <p
                      className="live-timer"
                      data-state={status?.state}
                      data-long={timerText.split(":").length > 2 || undefined}
                      aria-label={
                        overtime ? "Tiempo excedido" : "Tiempo restante"
                      }
                    >
                      {timerText}
                    </p>
                    {/* Each fact wraps as a unit so a label never strands from its value. */}
                    <p className="live-timer-caption">
                      {timerCaption({
                        online,
                        overtime,
                        remainingSeconds: focus.remainingSeconds,
                        overtimeSeconds: focus.overtimeSeconds,
                        planSeconds: active.durationSeconds,
                        elapsedSeconds: active.elapsedSeconds,
                      })}
                      {focus.resumesAt && (
                        <>
                          {" "}
                          ·{" "}
                          <span>se retoma a las {clock(focus.resumesAt)}</span>
                        </>
                      )}
                    </p>
                    {active.parts.length > 0 && (
                      <p className="live-part" aria-label="Parte en curso">
                        Parte{" "}
                        {Math.max(
                          1,
                          active.parts.findIndex((p) => p.id === partNow?.id) +
                            1,
                        )}{" "}
                        de {active.parts.length}
                        {partNow ? ` · ${partNow.title}` : ""}
                        {partNow?.personName ? ` · ${partNow.personName}` : ""}
                      </p>
                    )}
                    <div className="live-progress" aria-hidden="true">
                      <span style={{ width: `${progress}%` }} />
                    </div>
                    {rhythm && (
                      <p className="live-deviation" aria-label="Ritmo">
                        {rhythm}
                      </p>
                    )}
                  </>
                )}
              </section>
            )}
            {next && (
              <section
                className="panel live-card live-next"
                data-prepare={focus.prepare || undefined}
                data-big={!snapshot.canOperate || undefined}
                data-hero={waiting || undefined}
                aria-label="Próxima actividad"
              >
                {waiting && <p className="live-ready">Lista para iniciar</p>}
                {waiting && canStartClose && (
                  <label className="field">
                    Suplente del control (opcional)
                    <select
                      value=""
                      disabled={pending || !online}
                      onFocus={() =>
                        loadCandidates(readSubstituteCandidates, setSubstitutes)
                      }
                      onChange={(e) =>
                        void chooseSubstitute(
                          e.target.value === "none" ? "" : e.target.value,
                        )
                      }
                    >
                      <option value="">
                        {relay?.substituteName ?? "Sin suplente"}
                      </option>
                      {relay?.substituteName && (
                        <option value="none">Quitar suplente</option>
                      )}
                      {substituteCandidates(
                        substitutes,
                        relay?.substituteName,
                      ).map((c) => (
                        <option key={c.userId} value={c.userId}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {candidateError && (
                      <span role="alert" className="muted">
                        {candidateError}
                      </span>
                    )}
                  </label>
                )}
                <p className="live-tag">
                  {nextTag} · {nextWhen}
                </p>
                <h2>{nextName}</h2>
                <p className="live-next-meta">
                  {minutesLabel(next.durationSeconds)}
                  {nextResponsible.length > 0 &&
                    ` · Responsable: ${nextResponsible.join(", ")}`}
                </p>
                {nextSongs.length > 0 && (
                  <ol className="live-songs" aria-label="Canciones">
                    {nextSongs.map((song) => (
                      <li key={song.key}>
                        <span className="live-song-title">{song.title}</span>
                        {songLeadLabel(song) && (
                          <span className="live-song-lead">
                            {songLeadLabel(song)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
                {waiting && (
                  <p
                    className="live-planned-start"
                    aria-label="Inicio previsto"
                  >
                    {clock(Date.parse(next.plannedStart))}
                  </p>
                )}
                {nextPeople && (
                  <div className="live-people">
                    <h3>Quiénes intervienen</h3>
                    {nextPeople.mode === "names" ? (
                      nextPeople.people.length || next.guests.length ? (
                        <ul>
                          {next.guests.map((g, i) => (
                            <li key={`guest-${i}`}>
                              {guestLabel(g)} <small>(invitado)</small>
                            </li>
                          ))}
                          {nextPeople.people.map((p, i) => (
                            <li key={i}>{p}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="muted">Sin responsables asignados.</p>
                      )
                    ) : (
                      <>
                        <p className="live-teams">{nextPeople.teams}</p>
                        <details>
                          <summary>Ver los {nextPeople.total}</summary>
                          <ul>
                            {nextAll.map((p, i) => (
                              <li key={i}>
                                {p.name ?? "Persona asignada"}
                                {p.role ? ` · ${p.role}` : ""}
                              </li>
                            ))}
                          </ul>
                        </details>
                      </>
                    )}
                  </div>
                )}
                {next.parts.length > 0 && (
                  <div className="live-parts">
                    <h3>Partes</h3>
                    <ol>
                      {next.parts.map((p) => (
                        <li key={p.id}>
                          {p.title}{" "}
                          <small>
                            · {Math.round(p.durationSeconds / 60)} min
                          </small>
                          {p.personName ? (
                            <small> · {p.personName}</small>
                          ) : null}
                          {p.note && <p className="live-note">{p.note}</p>}
                          {Object.values(p.areaNotes).map((note, i) => (
                            <p key={i} className="live-note">
                              {note}
                            </p>
                          ))}
                        </li>
                      ))}
                    </ol>
                  </div>
                )}
                {next.files.map((file) => {
                  const href = resourceHref(file.id, file.url, file.hasFile);
                  return href ? (
                    <a
                      key={file.id}
                      className="live-file"
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {file.title}
                      <span className="muted"> · abre en otra pestaña</span>
                    </a>
                  ) : null;
                })}
              </section>
            )}
            {after.length > 0 && (
              <section className="live-after-list" aria-label="Después">
                <h2>Después</h2>
                <ol>
                  {after.map((b) => (
                    <li key={b.id}>
                      <time>{clock(b.estimatedStart)}</time>
                      <span>
                        {b.kind === "free" ? freeTimeLabel(b.name) : b.name}
                        <small> · {minutesLabel(b.durationSeconds)}</small>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {focus.last && (
              <section
                className="panel live-card live-after"
                aria-label="Después"
              >
                <h2>Después: cierre de la reunión</h2>
                <p className="muted">
                  Al finalizar esta actividad, cerrá la reunión desde «Más
                  acciones».
                </p>
              </section>
            )}
          </div>
          {snapshot.stageMessage && (
            <p className="notice live-stage-message" role="status">
              Mensaje en escenario: «{snapshot.stageMessage.body}»
            </p>
          )}
        </div>
        <div className="live-side">
          {showsLiveReplacements(snapshot.status) && (
            <LiveReplacements
              meetingId={snapshot.meetingId}
              replacements={replacements}
              canManageNow={snapshot.status === "running"}
            />
          )}
          <section
            className="panel live-plan"
            aria-label="Ejecución de actividades"
          >
            <details open={!mobileLayout} className="live-plan-fold">
              <summary>
                <strong>Planificado vs. real</strong>
              </summary>
              <p className="muted">Versión operativa {snapshot.version}</p>
              {done.length > 0 && (
                <details>
                  <summary>
                    {done.length} finalizada{done.length === 1 ? "" : "s"}
                  </summary>
                  <ol className="member-list">{done.map(row)}</ol>
                </details>
              )}
              <ol className="member-list">{rest.map(row)}</ol>
            </details>
          </section>
        </div>
      </div>
      {snapshot.canOperate &&
        snapshot.status === "running" &&
        (watching || (control && !control.hasController && !finished)) && (
          <section
            className="notice live-control-panel"
            aria-label="Control del vivo"
          >
            {watching && lostNotice?.kind === "lost" ? (
              <div className="live-alert" data-tone="warn">
                <AlertTriangle size={20} aria-hidden="true" />
                <p role="alert">
                  {lostNotice.highlighted && <strong>Sos el suplente. </strong>}
                  {lostNotice.text}
                </p>
                {lostNotice.offered && lostNotice.highlighted ? (
                  <Button
                    disabled={pending || !online}
                    onClick={() => void changeControl("accept")}
                  >
                    Aceptar el control
                  </Button>
                ) : lostNotice.offered ? (
                  <p className="muted" role="status">
                    Se le ofreció el control a{" "}
                    {lostNotice.substituteName ?? "la persona suplente"}
                    {lostNotice.offerSecondsLeft !== null
                      ? `. Si no responde, podés tomarlo en ${lostNotice.offerSecondsLeft} s.`
                      : "."}
                  </p>
                ) : (
                  <Button
                    disabled={pending || !online}
                    onClick={() => void changeControl("take")}
                  >
                    Tomar el control
                  </Button>
                )}
                <p className="live-readonly">
                  <Eye size={16} aria-hidden="true" />
                  Solo ver hasta que aceptes el control
                </p>
              </div>
            ) : watching ? (
              <TakeControl
                online={online}
                pending={pending}
                confirming={confirmTake}
                controllerName={control?.controllerName ?? null}
                error={controlError}
                canTake={canTake}
                onAsk={() => setConfirmTake(true)}
                onCancel={() => setConfirmTake(false)}
                onConfirm={() => void changeControl("take")}
              />
            ) : control && !control.hasController && !finished ? (
              <div className="live-alert" data-tone="bad">
                <AlertTriangle size={20} aria-hidden="true" />
                <p role="alert">El vivo está sin controlador</p>
                {controlError && <p role="alert">{controlError}</p>}
                {canTake === false ? (
                  <p className="muted" role="status">
                    Para tomar el control tenés que estar confirmado en esta
                    reunión.
                  </p>
                ) : (
                  <Button
                    disabled={pending || !online}
                    onClick={() => void changeControl("take")}
                  >
                    Tomar el control
                  </Button>
                )}
              </div>
            ) : null}
          </section>
        )}
      {snapshot.canOperate &&
        snapshot.status === "running" &&
        relay?.handover.pending &&
        (relay.handover.toMe || relay.handover.byMe) && (
          <section
            className="notice live-control-offer"
            aria-label="Cesión del control"
            data-testid="live-handover-offer"
          >
            {relay.handover.toMe ? (
              <>
                <p role="status">
                  <strong>Te ofrecen el control del vivo.</strong> Hasta que
                  aceptes, lo sigue teniendo quien lo cedió.
                  {` Vence en ${secondsLeftNow(relay.handover.secondsLeft, relay && relayReadAt ? now - relayReadAt : 0)} s.`}
                </p>
                <Button
                  disabled={pending || !online}
                  onClick={() => void answerHandover("accept")}
                >
                  Aceptar el control
                </Button>
                <Button
                  variant="outline"
                  disabled={pending || !online}
                  onClick={() => void answerHandover("decline")}
                >
                  Ahora no
                </Button>
              </>
            ) : (
              <>
                <p role="status">
                  Esperando que {relay.handover.toName ?? "la persona"} acepte
                  el control. Seguís con el control hasta que lo haga.
                  {` Vence en ${secondsLeftNow(relay.handover.secondsLeft, relay && relayReadAt ? now - relayReadAt : 0)} s.`}
                </p>
                <Button
                  variant="outline"
                  disabled={pending || !online}
                  onClick={() => void answerHandover("decline")}
                >
                  Cancelar la cesión
                </Button>
              </>
            )}
          </section>
        )}
      {relay?.controlRevoked && (
        <section
          className="notice live-control-lost"
          role="alertdialog"
          aria-label="Ya no tenés el control"
          data-testid="live-control-revoked"
        >
          <p>
            <strong>Ya no tenés el control.</strong>{" "}
            {relay.controlRevokedReason === "confirmation"
              ? "Dejaste de estar confirmado en esta reunión."
              : "Se desactivó tu facultad de operar el vivo."}{" "}
            Ya no podés avanzar las actividades desde esta pantalla.
          </p>
          <Button disabled={pending} onClick={() => void understoodLoss()}>
            Entendido
          </Button>
        </section>
      )}
      <LyricsUpdatedSignal
        meetingId={initial.meetingId}
        active={snapshot.status === "running"}
      />
      {changes.show && snapshot.canOperate && (
        <section
          className="notice live-pending-changes"
          aria-label="Cambios del programa"
          data-testid="live-pending-changes"
        >
          <p role="status">
            <strong>{changes.notice}.</strong>
            {pendingChanges?.sentByName
              ? ` Los envió ${pendingChanges.sentByName}.`
              : ""}
          </p>
          <details>
            <summary>Revisar los cambios</summary>
            <ul>
              {changes.lines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            {changes.currentQuestion === "changed" && (
              <p>
                Hay cambios en la actividad en curso. Podés dejarla como está
                ejecutándose o aplicarle los cambios también.
              </p>
            )}
            {changes.currentQuestion === "removed" && (
              <p>
                Los cambios quitan la actividad en curso. Si los aplicás, esa
                actividad termina ahora y queda sin actividad en curso.
              </p>
            )}
            {changes.canApply ? (
              <>
                {changes.currentQuestion !== "removed" && (
                  <Button
                    disabled={pending || !online}
                    onClick={() => void applyChanges(false)}
                  >
                    {changes.currentQuestion === "changed"
                      ? "Aplicar sin tocar la actividad en curso"
                      : "Aplicar cambios"}
                  </Button>
                )}{" "}
                {changes.currentQuestion !== "none" && (
                  <Button
                    variant="outline"
                    disabled={pending || !online}
                    onClick={() => void applyChanges(true)}
                  >
                    {changes.currentQuestion === "removed"
                      ? "Aplicar y quitar la actividad en curso"
                      : "Aplicar también a la actividad en curso"}
                  </Button>
                )}
              </>
            ) : (
              <p className="muted">{changes.blocked}</p>
            )}
          </details>
        </section>
      )}
      {interrupted.kind === "interrupted" &&
        (snapshot.canOperate || snapshot.canLead) && (
          <p className="notice" role="status" data-testid="live-interrupted">
            Jornada interrumpida. Las actividades realizadas y sus tiempos se
            conservan.
          </p>
        )}
      {interrupted.kind === "interrupted" &&
        snapshot.canLead &&
        resumeOptions && (
          <section
            className="notice live-resume"
            aria-label="Reanudar la jornada"
            data-testid="live-resume"
          >
            <p>
              <strong>Reanudar la jornada.</strong> Elegí cómo sigue. La
              interrupción no cuenta como tiempo de ejecución.
            </p>
            <label className="field">
              Cómo sigue
              <select
                value={resumeChoice}
                onChange={(e) => {
                  setResumeChoice(e.target.value);
                  setResumeMinutes("");
                }}
              >
                <option value="">Elegir…</option>
                {resumeOptions.interrupted && (
                  <option value={resumeOptions.interrupted.id}>
                    Continuar «{resumeOptions.interrupted.name}»
                  </option>
                )}
                {resumeOptions.pending.map((p) => (
                  <option key={p.id} value={p.id}>
                    Pasar a «{p.name}»
                  </option>
                ))}
                {!resumeOptions.interrupted && (
                  <option value="none">Sin actividad en curso</option>
                )}
              </select>
            </label>
            {resumeOptions.interrupted &&
              resumeChoice === resumeOptions.interrupted.id && (
                <label>
                  Minutos restantes{" "}
                  <input
                    type="number"
                    inputMode="numeric"
                    min={Math.max(
                      1,
                      Math.ceil(
                        resumeOptions.interrupted.remainingSeconds / 60,
                      ),
                    )}
                    max={Math.floor(
                      resumeOptions.interrupted.durationSeconds / 60,
                    )}
                    placeholder={String(
                      Math.ceil(
                        resumeOptions.interrupted.remainingSeconds / 60,
                      ),
                    )}
                    value={resumeMinutes}
                    onChange={(e) => setResumeMinutes(e.target.value)}
                  />
                  <span className="muted">
                    {" "}
                    Ya se ejecutaron{" "}
                    {Math.floor(
                      resumeOptions.interrupted.executedSeconds / 60,
                    )}{" "}
                    min de{" "}
                    {Math.floor(resumeOptions.interrupted.durationSeconds / 60)}
                    .
                    {resumeOptions.interrupted.remainingSeconds === 0
                      ? " Ya llegó al tiempo planificado: indicá el tiempo adicional."
                      : ""}
                  </span>
                </label>
              )}
            <Button
              disabled={
                pending ||
                !online ||
                !resumeChoice ||
                (resumeOptions.interrupted?.id === resumeChoice &&
                  resumeOptions.interrupted.remainingSeconds === 0 &&
                  resumeMinutes === "")
              }
              onClick={() => void resume()}
            >
              Reanudar la jornada
            </Button>
            <details>
              <summary>Cerrar jornada</summary>
              <p>No se podrá reanudar. Lo pendiente queda sin hacer.</p>
              <label className="live-close-confirm">
                <input
                  type="checkbox"
                  checked={closeDayAck}
                  onChange={(e) => setCloseDayAck(e.target.checked)}
                />{" "}
                Entiendo que es definitivo
              </label>
              <Button
                variant="outline"
                disabled={pending || !online || !closeDayAck}
                onClick={() => void closeDay()}
              >
                Cerrar jornada definitivamente
              </Button>
            </details>
          </section>
        )}
      {interrupted.kind === "pending" &&
        (snapshot.canOperate || snapshot.canLead) && (
          <InterruptionPanel
            view={interrupted}
            busy={pending || !online}
            choice={interruptChoice}
            onChoice={setInterruptChoice}
            onAct={(action, choice) => void interrupt(action, choice)}
          />
        )}
      {!operating && interrupted.canRequest && (
        <section className="live-actionbar" aria-label="Interrumpir jornada">
          {requestInterruption}
        </section>
      )}
      {operating &&
        snapshot.status === "running" &&
        !canStartClose &&
        !allDone && (
          <p className="muted" data-testid="live-lead-note">
            Solo el Coordinador de reunión o Admin puede cerrar la reunión.
          </p>
        )}
      {operating && (
        <section className="live-actionbar" aria-label="Acciones en vivo">
          {startWarning && (
            <p className="live-start-warning" role="alert">
              {startWarning}
            </p>
          )}
          <LiveActionsMenu
            everyone={menu.everyone}
            leaders={menu.leaders}
            more={menu.more}
            disabled={(action) =>
              action === "message" || action === "note"
                ? action === "message" && !online
                : !online || pending || (action === "finish_block" && !active)
            }
            onSelect={chooseMenuAction}
          />
          {allDone && canStartClose && (
            <details
              onToggle={(e) => {
                if (!e.currentTarget.open)
                  setCloseFoldRound((round) => round + 1);
              }}
            >
              <summary className="button button-primary">
                Cerrar reunión
              </summary>
              <LiveCloseConfirm
                key={closeFoldRound}
                disabled={pending || !online}
                onConfirm={() => void operate("close")}
              />
            </details>
          )}
          {snapshot.status === "ready" && !canStartClose ? (
            <p className="muted" data-testid="live-lead-note">
              Solo el Coordinador de reunión o Admin puede iniciar la reunión.
            </p>
          ) : snapshot.status === "ready" && canTake === false ? (
            <p role="status">
              Para iniciar tenés que estar confirmado en esta reunión.{" "}
              <Link href="/respuestas" className="link-action">
                Ver mis pendientes
              </Link>
            </p>
          ) : snapshot.status === "ready" ? (
            confirmStart ? (
              <>
                <Button
                  variant="outline"
                  onClick={() => setConfirmStart(false)}
                >
                  Cancelar
                </Button>
                <Button
                  disabled={pending || !online || !snapshot.blocks.length}
                  onClick={() => {
                    setConfirmStart(false);
                    void operate("start");
                  }}
                >
                  Confirmar inicio
                </Button>
              </>
            ) : (
              <Button
                disabled={pending || !online || !snapshot.blocks.length}
                onClick={() => setConfirmStart(true)}
              >
                Iniciar reunión
              </Button>
            )
          ) : !online && advance ? (
            <Button disabled>Esperando conexión…</Button>
          ) : (
            advance
          )}
        </section>
      )}
      <LiveDialog
        open={dialog === "message"}
        title="Enviar mensaje"
        onClose={() => setDialog(null)}
      >
        {operating && (
          <LiveMessageComposer
            meetingId={snapshot.meetingId}
            teams={snapshot.messageTeams}
            stageMessage={snapshot.stageMessage?.body ?? null}
            disabled={!online}
            onChange={() => void refresh()}
          />
        )}
      </LiveDialog>
      <LiveDialog
        open={dialog === "note"}
        title="Indicación del bloque"
        onClose={() => setDialog(null)}
      >
        {notes.length > 0 ? (
          notes.map((note) => (
            <div key={note.tag} className="live-note">
              <h3>
                {note.tag} · {note.name}
              </h3>
              <p>{note.text}</p>
            </div>
          ))
        ) : (
          <p className="muted">
            Ni la actividad en curso ni la que sigue tienen indicación para en
            vivo.
          </p>
        )}
      </LiveDialog>
      <LiveDialog
        open={dialog === "handover"}
        title="Ceder el control"
        description="La persona que elijas recibe el control del vivo cuando lo acepte. Hasta entonces lo seguís teniendo vos."
        onClose={() => setDialog(null)}
      >
        <label className="field">
          Persona que recibe el control
          <select
            defaultValue=""
            disabled={pending || !online}
            onChange={(e) => {
              void handOver(e.target.value);
              setDialog(null);
            }}
          >
            <option value="" disabled>
              Elegir quién recibe
            </option>
            {candidates
              .filter((c) => c.name)
              .map((c) => (
                <option key={c.userId} value={c.userId}>
                  {c.detail ? `${c.name} · ${c.detail}` : c.name}
                </option>
              ))}
          </select>
          {candidateError && (
            <span role="alert" className="muted">
              {candidateError}
            </span>
          )}
        </label>
      </LiveDialog>
      <LiveDialog
        open={dialog === "interrupt"}
        title="Interrumpir jornada"
        description="La jornada se detiene y se avisa a las personas asignadas. Se conservan las actividades realizadas y sus tiempos; las que no empezaron quedan como no realizadas. Si otra persona controla el vivo, primero se le pregunta si la actividad en curso terminó o se interrumpió."
        onClose={() => setDialog(null)}
      >
        <Button
          variant="outline"
          disabled={pending || !online}
          onClick={() => {
            void interrupt("request");
            setDialog(null);
          }}
        >
          Pedir la interrupción
        </Button>
      </LiveDialog>
      <LiveDialog
        open={dialog === "close"}
        title="Cerrar reunión"
        description={closeWarning(active?.name ?? null)}
        onClose={() => setDialog(null)}
      >
        <LiveCloseConfirm
          disabled={pending || !online}
          onConfirm={() => {
            setDialog(null);
            void operate("close");
          }}
        />
      </LiveDialog>
      {stage && (
        <dialog
          ref={stageDialog}
          className="live-stage"
          aria-labelledby="live-stage-now"
          aria-modal="true"
          onClose={closeStage}
        >
          <div className="live-stage-top">
            <span>{snapshot.title}</span>
            <time>{timeLabel(now, snapshot.timezone, { seconds: true })}</time>
            <button
              type="button"
              className="icon-button"
              autoFocus
              aria-label="Salir de vista escenario"
              title="Salir de vista escenario"
              onClick={() => stageDialog.current?.close()}
            >
              <LogOut size={20} aria-hidden="true" />
            </button>
          </div>
          {snapshot.stageMessage && (
            <StageMessage body={snapshot.stageMessage.body} />
          )}
          <section
            className="live-card live-now"
            data-active={!!active || undefined}
            data-overtime={overtime || undefined}
            data-free={focus.free || undefined}
          >
            <div className="live-stage-head">
              <p className="live-tag">{active ? nowTag : "Ahora"}</p>
              {active && status && rhythm && (
                <span
                  className="live-stage-status"
                  data-state={stageRhythmState(
                    active.deviationSeconds,
                    overtime,
                    status.state,
                  )}
                  title={stageRhythm?.full}
                >
                  <span
                    aria-hidden={
                      (stageRhythm && stageRhythm.short !== stageRhythm.full) ||
                      undefined
                    }
                  >
                    {stageRhythm?.short ?? rhythm}
                  </span>
                  {stageRhythm && stageRhythm.short !== stageRhythm.full && (
                    <span className="visually-hidden">{stageRhythm.full}</span>
                  )}
                </span>
              )}
            </div>
            <h2 id="live-stage-now" className="live-stage-now">
              {heading}
            </h2>
            {active && (
              <>
                <p
                  className="live-stage-timer"
                  data-state={status?.state}
                  aria-label={overtime ? "Tiempo excedido" : "Tiempo restante"}
                >
                  {overtime
                    ? `+${durationLabel(focus.overtimeSeconds)}`
                    : durationLabel(focus.remainingSeconds)}
                </p>
                <div className="live-progress" aria-hidden="true">
                  <span style={{ width: `${progress}%` }} />
                </div>
                <p className="live-stage-meta">
                  {overtime ? "de más" : "restantes"} · de{" "}
                  {minutesLabel(active.durationSeconds)}
                  {focus.resumesAt
                    ? ` · se retoma a las ${clock(focus.resumesAt)}`
                    : ""}
                </p>
                {active.parts.length > 0 && (
                  <p className="live-stage-meta" aria-label="Parte en curso">
                    {partIndicator(active)}
                  </p>
                )}
              </>
            )}
          </section>
          {next ? (
            <section
              className="live-card live-next"
              data-prepare={focus.prepare || undefined}
            >
              <p className="live-tag">
                {nextTag} · {nextWhen}
              </p>
              <p className="live-stage-next">{nextName}</p>
              {stageNextNote(menu, next) && (
                <p className="live-stage-next-note">
                  {stageNextNote(menu, next)}
                </p>
              )}
              {next.guests.length > 0 && (
                <p className="live-stage-meta">
                  Invitado: {next.guests.map(guestLabel).join(" · ")}
                </p>
              )}
              {nextPeople &&
                (nextPeople.mode === "names" ? (
                  nextPeople.people.length > 0 && (
                    <p className="live-stage-meta">
                      {nextAll
                        .map((p) => p.name ?? p.role ?? "Persona asignada")
                        .join(" · ")}
                    </p>
                  )
                ) : (
                  <p className="live-stage-meta">
                    {nextPeople.teams.replace(/ \(\d+\)/g, "")} ·{" "}
                    {nextPeople.total} personas
                  </p>
                ))}
            </section>
          ) : (
            <p className="live-stage-next">
              {focus.last
                ? "Después: cierre de la reunión"
                : "Sin actividades pendientes"}
            </p>
          )}
          {/* VIVO-7: whoever only watches does not get a button that errors. */}
          {advance && holdsControl && <StageControls>{advance}</StageControls>}
        </dialog>
      )}
    </>
  );
}
