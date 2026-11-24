import { nowKey } from "@/lib/public-now";
import type { PublicRow } from "@/components/public-agenda";

export type PublicMeeting = {
  id: string;
  startsAt: string;
  endsAt: number;
  timezone: string;
  durationSeconds: number;
  // Activity running now (public blocks only), for the «Ahora» line.
  running: string | null;
};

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

// The public agenda returns every public block of the upcoming meetings, ordered
// by start. The home page needs one line per meeting: when it starts, how long
// it lasts and, for the first one that has not ended, what is running.
export function summarizeMeetings(
  rows: PublicRow[],
  nowKeys: Set<string>,
  now: number,
) {
  const byMeeting = new Map<string, PublicRow[]>();
  for (const row of rows) {
    byMeeting.set(row.meeting_id, [
      ...(byMeeting.get(row.meeting_id) ?? []),
      row,
    ]);
  }
  const meetings: PublicMeeting[] = [];
  for (const [id, blocks] of byMeeting) {
    const starts = blocks.map((b) => Date.parse(b.starts_at));
    const ends = blocks.map(
      (b) => Date.parse(b.starts_at) + b.duration_seconds * 1000,
    );
    const first = blocks[starts.indexOf(Math.min(...starts))];
    const start = Math.min(...starts);
    const end = Math.max(...ends);
    meetings.push({
      id,
      startsAt: first.starts_at,
      endsAt: end,
      timezone: first.timezone,
      durationSeconds: Math.round((end - start) / 1000),
      running:
        blocks.find((b) => nowKeys.has(nowKey(id, b.sort_order)))?.activity ??
        null,
    });
  }
  const upcoming = meetings
    .filter((m) => m.endsAt >= now)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  return { next: upcoming[0] ?? null, later: upcoming.slice(1) };
}

// «2026-11-29» in the meeting's own time zone: what a date tile needs.
export function meetingDateKey(startsAt: string, timezone: string) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone }).format(
    new Date(startsAt),
  );
}
