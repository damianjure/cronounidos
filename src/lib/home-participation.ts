import type { CalendarAssignment } from "@/lib/calendar/ics";

export type ParticipationMeeting = {
  id: string;
  title: string;
  startsAt: string;
  /** When the person's own turn starts: the earliest activity assigned to them, if known. */
  turnStartsAt?: string | null;
  date: string;
  // Some row of this meeting still waits for an answer.
  pending: boolean;
  /** «Guitarra · Música»: the post whose answer `status` shows, for «Te toca …». */
  post: string | null;
  /** The meeting's answer: waiting wins, then «Aún no lo sé», then the rest. */
  status: "pending" | "confirmed" | "unavailable" | "unsure";
};

const RANK = { pending: 0, unsure: 1, unavailable: 2, confirmed: 3 } as const;

/** «Guitarra · Música» from a role and a team; null when neither is set. */
export function postName(role: string | null, team: string | null) {
  return [role, team].filter(Boolean).join(" · ") || null;
}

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
      const turn = row.activity_starts_at ?? null;
      if (
        turn &&
        (!known.turnStartsAt ||
          Date.parse(turn) < Date.parse(known.turnStartsAt))
      )
        known.turnStartsAt = turn;
      if (RANK[row.status] < RANK[known.status]) {
        known.status = row.status;
        known.post = postName(row.role, row.team) ?? known.post;
      }
      continue;
    }
    byMeeting.set(row.meeting_id, {
      id: row.meeting_id,
      title: row.title,
      startsAt: row.starts_at,
      turnStartsAt: row.activity_starts_at ?? null,
      date: dateOf(row.starts_at),
      pending,
      post: postName(row.role, row.team),
      status: row.status,
    });
  }
  return [...byMeeting.values()]
    .filter((meeting) => meeting.date >= today)
    .sort((a, b) => Number(b.pending) - Number(a.pending));
}

/**
 * «Tus próximas fechas»: by date, without the meeting the card already shows,
 * and never dropping the nearest confirmed one.
 */
export function upcomingDates(
  meetings: ParticipationMeeting[],
  shownId: string | undefined,
  limit: number,
) {
  const byDate = meetings
    .filter((meeting) => meeting.id !== shownId)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const list = byDate.slice(0, limit);
  const confirmed = byDate.find((meeting) => meeting.status === "confirmed");
  if (confirmed && !list.includes(confirmed)) list[limit - 1] = confirmed;
  return list;
}
