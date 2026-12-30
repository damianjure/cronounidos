// What the live console reads off the snapshot and the clock: nothing here keeps
// state, so the same inputs always draw the same screen.
import { timeLabel } from "@/lib/date-label";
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
import { rhythmLabel, stageOffsetLabel } from "@/lib/live/presentation";
import { freeTimeLabel } from "@/lib/agenda/model";
import { nextStep, runningPart } from "@/lib/program/parts";
import { responsibleNames } from "@/lib/live/songs";

export function liveView(snapshot: LiveSnapshot, now: number) {
  // A Responsable or Admin always can; a confirmed Integrante too (E15 T8).
  const canStartClose = snapshot.canStartClose || snapshot.canLead;
  const timing = liveTiming(snapshot, now);
  const interrupted = snapshot.status === "interrupted";
  // Interrupted, nothing is on and nothing follows until somebody resumes it:
  // the clock stands still, so neither the time left nor what comes next is true.
  const running = liveFocus(snapshot, timing, now);
  const focus = interrupted
    ? {
        ...running,
        active: null,
        next: null,
        last: false,
        free: false,
        prepare: false,
        overtimeSeconds: 0,
      }
    : running;
  const { active, next } = focus;
  const finished = snapshot.status === "finished";
  const waiting = snapshot.status === "ready";
  const allDone =
    snapshot.status === "running" &&
    snapshot.blocks.length > 0 &&
    snapshot.blocks.every((block) => block.status === "finished");
  const clock = (instant: number) => timeLabel(instant, snapshot.timezone);
  const heading = finished
    ? "Reunión cerrada"
    : interrupted
      ? "La reunión está interrumpida"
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
  const nowTag = interrupted ? "Interrumpida" : focus.free ? "Libre" : "Ahora";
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
  return {
    canStartClose,
    timing,
    focus,
    active,
    next,
    finished,
    interrupted,
    waiting,
    allDone,
    clock,
    heading,
    overtime,
    timerText,
    status,
    nowTag,
    rhythm,
    stageRhythm,
    progress,
    nextName,
    nextTag,
    nextWhen,
    nextResponsible,
    after,
    notes,
    nextAll,
    nextPeople,
    pendingAnswers,
    step,
    partNow,
  };
}

export type LiveView = ReturnType<typeof liveView>;
