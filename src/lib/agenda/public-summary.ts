import { timeLabel } from "@/lib/date-label";

export function durationLabel(seconds: number) {
  const minutes = Math.max(1, Math.round(seconds / 60));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

// «domingo 8 de noviembre», in the meeting's own time zone. Built from parts so
// the locale's punctuation (commas, «de») never leaks into the copy.
export function meetingDayLabel(startsAt: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("es-AR", {
    timeZone: timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
  }).formatToParts(new Date(startsAt));
  const part = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${part("weekday")} ${part("day")} de ${part("month")}`;
}

// Only the first letter: CSS «capitalize» would also turn «de» into «De».
export function upperFirst(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** «Domingo 17 de enero, 10:00»: how a meeting is named outside the app. */
export function meetingWhen(startsAt: string, timezone: string) {
  return `${upperFirst(meetingDayLabel(startsAt, timezone))}, ${timeLabel(startsAt, timezone)}`;
}

// «2026-11-29» in the meeting's own time zone: what a date tile needs.
export function meetingDateKey(startsAt: string, timezone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(
    new Date(startsAt),
  );
}
