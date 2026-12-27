const stamp = (ms: number) =>
  new Date(ms)
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");

/** «Agendar»: a Google Calendar event for one public meeting (times in UTC). */
export function calendarLink(meeting: {
  startsAt: string;
  durationSeconds: number;
  title: string;
  address: string | null | undefined;
}) {
  const start = new Date(meeting.startsAt).getTime();
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: meeting.title,
    dates: `${stamp(start)}/${stamp(start + meeting.durationSeconds * 1000)}`,
  });
  const where = meeting.address?.trim();
  if (where) params.set("location", where);
  return `https://calendar.google.com/calendar/render?${params}`;
}
