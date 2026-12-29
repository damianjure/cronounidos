import { durationLabel, minutesLabel, type liveFocus } from "./model";

// Timer health and the start offset are different facts. Show only one rhythm
// verdict in the hero; the execution rows retain the actual start offset.
export function rhythmLabel(focus: ReturnType<typeof liveFocus>) {
  if (!focus.active || focus.free) return null;
  if (focus.overtimeSeconds > 0)
    return `Pasado ${minutesLabel(focus.overtimeSeconds)}`;
  return startOffsetLabel(focus.active.deviationSeconds);
}
export function startOffsetLabel(seconds: number) {
  if (Math.abs(seconds) < 60) return "En hora";
  if (Math.abs(seconds) >= 12 * 3600) return "Programada para otro día";
  return closingOffsetLabel(seconds);
}

// A closure can legitimately be hours away from plan; it is not a start on a
// different day. Keep that fact distinct from the hero's start warning.
export function closingOffsetLabel(seconds: number) {
  if (Math.abs(seconds) < 60) return "En hora";
  // A difference of a day or more is a meeting planned for another date, not
  // a closure «394 h» late.
  if (Math.abs(seconds) >= 24 * 3600) return "Planificada para otro día";
  return `${minutesLabel(Math.abs(seconds))} ${seconds > 0 ? "demorado" : "adelantado"}`;
}

// The select already shows the current substitute as its selected option; the
// list must not offer the same person again (nor people without a name).
export function substituteCandidates<
  T extends { name: string | null | undefined },
>(candidates: T[], currentName: string | null | undefined) {
  return candidates.filter((c) => c.name && c.name !== currentName);
}

// Starting cannot be undone, so the confirmation says when the meeting is for
// another day. Days are compared in the church's time zone.
export function otherDayStartWarning(
  plannedStart: string | undefined,
  now: number,
  timeZone: string,
) {
  if (!plannedStart) return null;
  const planned = new Date(plannedStart);
  const day = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  if (day.format(planned) === day.format(now)) return null;
  const label = new Intl.DateTimeFormat("es-AR", {
    timeZone,
    weekday: "long",
    day: "numeric",
    month: "long",
  })
    .format(planned)
    .replace(",", "");
  return `Esta reunión es del ${label}, no de hoy. Una vez iniciada no se puede volver atrás.`;
}

// The clock sub-line: «quedan 7:59 de 8 min · transcurrido 00:01». Minutes lose
// their leading zero so the phrase reads as speech, not as a counter.
export function timerCaption(input: {
  online: boolean;
  overtime: boolean;
  remainingSeconds: number;
  overtimeSeconds: number;
  planSeconds: number;
  elapsedSeconds: number;
}) {
  const word = !input.online
    ? "estimado"
    : input.overtime
      ? "pasado"
      : "quedan";
  const left = durationLabel(
    input.overtime ? input.overtimeSeconds : input.remainingSeconds,
  ).replace(/^(−?)0(\d)/, "$1$2");
  return `${word} ${left} de ${minutesLabel(input.planSeconds)} · transcurrido ${durationLabel(input.elapsedSeconds)}`;
}

// «Sigue» names a voice only when someone is assigned; no voice prints nothing.
export function songLeadLabel(song: {
  hasLead: boolean | null;
  leadName: string | null;
}) {
  return song.hasLead ? (song.leadName ?? "Voz asignada") : null;
}

// Stage pill: the short form fits at 360 px («+27 min» ahead, «−5 min» behind);
// the full text stays as the accessible name.
/** Color state of the stage rhythm pill: running a minute or more late is
 *  red («late»), never the timer's green (owner, 09/12/2026). Overtime keeps
 *  its own state. */
export function stageRhythmState(
  deviationSeconds: number,
  overtime: boolean,
  timerState: string,
) {
  return !overtime && deviationSeconds >= 60 ? "late" : timerState;
}
export function stageOffsetLabel(seconds: number) {
  const full = startOffsetLabel(seconds);
  if (Math.abs(seconds) < 60 || Math.abs(seconds) >= 12 * 3600)
    return { short: full, full };
  return {
    short: `${seconds > 0 ? "−" : "+"}${minutesLabel(Math.abs(seconds))}`,
    full,
  };
}

/**
 * F15A: answers still missing before the start; null when there are none. The
 * snapshot counts assignments, not people (one person may hold two), so the
 * words say answers: «Personas» counts the people.
 */
export function prestartSummary(
  c: { unavailable: number; pending: number } | null,
): string | null {
  if (!c) return null;
  const parts = [
    c.unavailable > 0 ? `${c.unavailable} «No puedo»` : null,
    c.pending > 0
      ? `${c.pending} ${c.pending === 1 ? "respuesta pendiente" : "respuestas pendientes"}`
      : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}
