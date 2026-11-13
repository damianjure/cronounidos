import { z } from "zod";
import { freeTimeLabel } from "@/lib/agenda/model";
import { argentinaDate } from "@/lib/schedule-list";
const isoDay = /^\d{4}-\d{2}-\d{2}$/;
// Report period from the query, defaulting to the last 90 days.
export function reportRange(
  query: { desde?: string; hasta?: string },
  now: Date = new Date(),
) {
  const today = argentinaDate(now);
  const ninety = argentinaDate(new Date(now.getTime() - 90 * 86400000));
  return {
    from: query.desde && isoDay.test(query.desde) ? query.desde : ninety,
    to: query.hasta && isoDay.test(query.hasta) ? query.hasta : today,
  };
}
// Rows returned by public.timing_report(): finished meetings, frozen plan.
export const timingReport = z.array(
  z.object({
    meetingId: z.uuid(),
    title: z.string(),
    date: z.string(),
    plannedStart: z.string(),
    startedAt: z.string(),
    closedAt: z.string(),
    // Who closed the live meeting (absent in older reports).
    closedBy: z.string().nullable().default(null),
    plannedSeconds: z.number(),
    actualSeconds: z.number(),
    blocks: z.array(
      z.object({
        name: z.string(),
        // Absent in reports from before free time was listed.
        free: z.boolean().default(false),
        plannedStart: z.string(),
        plannedSeconds: z.number(),
        actualStart: z.string().nullable(),
        actualSeconds: z.number().nullable(),
        // The activity was still running when the meeting was closed.
        endedByClose: z.boolean().default(false),
      }),
    ),
  }),
);
export type TimingMeeting = z.infer<typeof timingReport>[number];
const minutes = (seconds: number) => Math.round(seconds / 60);
const minutesBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 60000);
// An activity is on time if it lasted at most one minute more than planned.
export const ON_TIME_GRACE_SECONDS = 60;
export function timingRows(meeting: TimingMeeting) {
  const rows = meeting.blocks.map((b) => {
    const executed = b.actualStart !== null && b.actualSeconds !== null;
    return {
      name: b.free ? freeTimeLabel(b.name) : b.name,
      free: b.free,
      plannedStart: b.plannedStart,
      actualStart: b.actualStart,
      startDiff: b.actualStart
        ? minutesBetween(b.plannedStart, b.actualStart)
        : null,
      plannedMinutes: minutes(b.plannedSeconds),
      actualMinutes: b.actualSeconds === null ? null : minutes(b.actualSeconds),
      durationDiff:
        b.actualSeconds === null
          ? null
          : minutes(b.actualSeconds - b.plannedSeconds),
      onTime:
        executed &&
        b.actualSeconds! <= b.plannedSeconds + ON_TIME_GRACE_SECONDS,
      executed,
      endedByClose: b.endedByClose,
    };
  });
  // Free time is listed but is not an activity that can be on time or missed.
  const activities = rows.filter((r) => !r.free);
  return {
    rows,
    summary: {
      executed: activities.filter((r) => r.executed).length,
      total: activities.length,
      onTime: activities.filter((r) => r.onTime).length,
      startDiff: minutesBetween(meeting.plannedStart, meeting.startedAt),
      plannedMinutes: minutes(meeting.plannedSeconds),
      actualMinutes: minutes(meeting.actualSeconds),
      totalDiff: minutes(meeting.actualSeconds - meeting.plannedSeconds),
    },
  };
}

// Whole minutes up to 3 hours; beyond that hours (and days past 2), so a
// session that closed days late reads "2 d 3 h" and not "4380 min".
export function durationLabel(minutes: number) {
  const m = Math.round(Math.abs(minutes));
  if (m < 180) return `${m} min`;
  const hours = Math.floor(m / 60);
  const rest = m % 60;
  if (hours < 48) return rest ? `${hours} h ${rest} min` : `${hours} h`;
  const days = Math.floor(hours / 24);
  const h = hours % 24;
  return h ? `${days} d ${h} h` : `${days} d`;
}
