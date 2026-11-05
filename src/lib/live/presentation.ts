import { minutesLabel, type liveFocus } from "./model";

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
  return `${minutesLabel(Math.abs(seconds))} ${seconds > 0 ? "demorado" : "adelantado"}`;
}
