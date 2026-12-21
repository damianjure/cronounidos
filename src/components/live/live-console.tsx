"use client";
import {
  showsLiveReplacements,
  type LiveReplacementSummary,
} from "@/lib/live/replacements";
import { LiveReplacements } from "./live-replacements";
import { STALE_MESSAGE, recheckConnection } from "@/lib/connectivity";
import { TakeControl } from "@/components/live/take-control";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Eye, LogOut, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBackDismiss } from "@/components/ui/use-back-dismiss";
import { AccessDenied } from "@/components/access-denied";
import { timeLabel } from "@/lib/date-label";
import { browserClient } from "@/lib/supabase/browser";
import {
  timerStatus,
  durationLabel,
  liveFocus,
  liveTiming,
  minutesLabel,
  blockPeople,
  peopleSummary,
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
  prestartSummary,
} from "@/lib/live/presentation";
import { freeTimeLabel, guestLabel, resourceHref } from "@/lib/agenda/model";
import {
  canActAsController,
  liveRelay,
  LIVE_HEARTBEAT_MS,
} from "@/lib/live/model";
import { relayNotice, secondsLeftNow, startHeartbeat } from "@/lib/live/relay";
import { interruptionView } from "@/lib/live/interruption";
import { pendingChangesView } from "@/lib/live/pending-changes";
import { LyricsUpdatedSignal } from "@/components/live/lyrics-updated-signal";
import { sendClientEvent } from "@/lib/client-beacon";
import { useLiveSync } from "./use-live-sync";
import { runLiveAction } from "@/lib/live/run-action";
import { nextStep, partIndicator, runningPart } from "@/lib/program/parts";
import { useMobileLayout } from "@/components/use-mobile-layout";
import { StageControls } from "./stage-controls";
import { StageMessage } from "./stage-message";
import { InterruptionPanel } from "./interruption-panel";
import { LiveMessageComposer } from "./live-message-composer";
import { LiveActionsMenu } from "./live-actions-menu";
import { LiveDialog } from "./live-dialog";
import { HandoverPicker } from "./handover-picker";
import { LiveCloseConfirm } from "./live-close-confirm";
import { LiveStartConfirm } from "./live-start-confirm";
import { useBlockSongs } from "./use-block-songs";
import { useWorshipSongs } from "./use-worship-songs";
import { closeWarning, liveMenu, type LiveMenuAction } from "@/lib/live/menu";
import { useKeepFocus } from "@/components/use-keep-focus";
import { LiveAnnouncer } from "@/components/live/live-announcer";
import { liveAnnouncement } from "@/lib/live/announcement";
import { LiveNotes } from "@/components/live/live-notes";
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
} from "@/lib/live-actions";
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
  // Reading, clock, Realtime and reconnection live in useLiveSync; this
  // component keeps the screen and the commands.
  const {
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
    replacements,
    refresh,
    apply,
    applyRelay,
    mounted,
    supabase,
    lastReadOk,
  } = useLiveSync(initial, initialReplacements);
  const [pending, setPending] = useState(false);
  useKeepFocus(pending);
  const [retrying, setRetrying] = useState(false);
  const [retryNote, setRetryNote] = useState("");
  // Remounts the fold's confirmation box each time the fold is closed.
  const [closeFoldRound, setCloseFoldRound] = useState(0);
  const [confirmStart, setConfirmStart] = useState(false);
  const [stage, setStage] = useState(false);
  const mobileLayout = useMobileLayout();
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
  const request = useRef<{
    meetingId: string;
    version: number;
    requestId: string;
    command: Command;
  } | null>(null);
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
    // Back to what opened it: the header button, or «Más acciones» for who operates.
    (
      stageTrigger.current ??
      document.querySelector<HTMLElement>(".live-more-trigger")
    )?.focus();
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
  }, [
    running,
    iControl,
    canOperate,
    initial.meetingId,
    applyRelay,
    mounted,
    supabase,
  ]);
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
  }, [
    running,
    iControl,
    canOperate,
    initial.meetingId,
    applyRelay,
    mounted,
    supabase,
  ]);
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
    if (action === "stage") setStage(true);
    else if (action === "sync") void refresh();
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
    stage: !finished,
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
      <LiveAnnouncer
        text={liveAnnouncement({
          status: snapshot.status,
          now: focus.free ? null : (active?.name ?? null),
          part: partNow?.title,
          next: nextName ?? null,
        })}
      />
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
          {!finished && !operating && (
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
            Antes de empezar: {prestartSummary(snapshot.confirmations)}
          </span>
          <Link className="button button-outline" href={answersHref}>
            Ver respuestas
          </Link>
        </p>
      )}
      {/* Who has the control goes before the program: an offer lasts 2 minutes. */}
      {snapshot.canOperate &&
        snapshot.status === "running" &&
        // An offer to this person is answered alone, without «Tomar el control».
        !(relay?.handover.pending && relay.handover.toMe) &&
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
                    {!snapshot.canOperate && <LiveNotes block={active} />}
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
                {/* The parts below carry their own notes. */}
                {!snapshot.canOperate && (
                  <LiveNotes block={{ ...next, parts: [] }} />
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
              <details className="live-after-list" aria-label="Después">
                <summary>
                  Después · {after.length}{" "}
                  {after.length === 1 ? "actividad" : "actividades"}
                </summary>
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
              </details>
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
              <Link href="/bandeja?tab=responder" className="link-action">
                Ver mis pendientes
              </Link>
            </p>
          ) : snapshot.status === "ready" ? (
            confirmStart ? (
              <LiveStartConfirm
                summary={prestartSummary(snapshot.confirmations)}
                answersHref={answersHref}
                disabled={pending || !online || !snapshot.blocks.length}
                onCancel={() => setConfirmStart(false)}
                onConfirm={() => {
                  setConfirmStart(false);
                  void operate("start");
                }}
              />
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
        <HandoverPicker
          candidates={candidates}
          disabled={pending || !online}
          error={candidateError}
          onSend={(userId) => {
            void handOver(userId);
            setDialog(null);
          }}
          onCancel={() => setDialog(null)}
        />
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
              {snapshot.canOperate && stageNextNote(menu, next) && (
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
