import { shortDayLabel } from "@/lib/home-emphasis";

/** «10:00» plus the length of the program: «12:17». Null without either. */
export function clockAfter(
  start: string | undefined,
  durationSeconds: number | null | undefined,
) {
  const match = /^(\d{1,2}):(\d{2})/.exec(start ?? "");
  if (!match || !durationSeconds) return null;
  const minutes =
    Number(match[1]) * 60 + Number(match[2]) + Math.floor(durationSeconds / 60);
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(Math.floor(minutes / 60) % 24)}:${two(minutes % 60)}`;
}

type Schedule = {
  date: string;
  time?: string;
  durationSeconds: number | null | undefined;
};
const clockRange = ({ time, durationSeconds }: Schedule) =>
  [time, clockAfter(time, durationSeconds)].filter(Boolean).join("–");

/**
 * When the draft happens, only if it is not when the published program does:
 * «10:30–12:50», with the day in front when it changed.
 */
export function draftSchedule(draft: Schedule, published: Schedule) {
  const day =
    draft.date && draft.date !== published.date
      ? shortDayLabel(draft.date)
      : null;
  const clock = clockRange(draft);
  if (!day && clock === clockRange(published)) return null;
  return [day, clock].filter(Boolean).join(" · ") || null;
}

export type MeetingSeries = { title: string; number: number | null };

/** «Raíces N.º 1»: how the meeting's card names the series. */
export function seriesLabel(series: MeetingSeries | null) {
  if (!series) return null;
  return series.number ? `${series.title} N.º ${series.number}` : series.title;
}
