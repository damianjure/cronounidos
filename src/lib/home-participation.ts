import type { CalendarAssignment } from "@/lib/calendar/ics";

export type ParticipationMeeting = {
  id: string;
  title: string;
  startsAt: string;
  date: string;
  // Some row of this meeting still waits for an answer.
  pending: boolean;
};

// Upcoming meetings the person is assigned to, one per meeting. Those with
// something still to answer come first (stable inside each group), so the
// «Por confirmar» card never shows a meeting already answered (CONF-1).
export function participationMeetings(
  rows: CalendarAssignment[],
  today: string,
  dateOf: (startsAt: string) => string,
): ParticipationMeeting[] {
  const byMeeting = new Map<string, ParticipationMeeting>();
  for (const row of rows) {
    const known = byMeeting.get(row.meeting_id);
    const pending = row.status === "pending" || row.status === "unsure";
    if (known) {
      known.pending ||= pending;
      continue;
    }
    byMeeting.set(row.meeting_id, {
      id: row.meeting_id,
      title: row.title,
      startsAt: row.starts_at,
      date: dateOf(row.starts_at),
      pending,
    });
  }
  return [...byMeeting.values()]
    .filter((meeting) => meeting.date >= today)
    .sort((a, b) => Number(b.pending) - Number(a.pending));
}
