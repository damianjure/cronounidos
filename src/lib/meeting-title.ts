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

export type MeetingSeries = { title: string; number: number | null };

/** «Raíces N.º 1»: how the meeting's card names the series. */
export function seriesLabel(series: MeetingSeries | null) {
  if (!series) return null;
  return series.number ? `${series.title} N.º ${series.number}` : series.title;
}
