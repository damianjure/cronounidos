import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { calendarAssignment } from "@/lib/calendar/ics";
import { timeLabel } from "@/lib/date-label";
import { participationMeetings } from "@/lib/home-participation";

/**
 * The time of one's own turn per meeting, as Inicio shows it, read from the
 * published plan (`my_assignment_calendar`). Declined rows and past meetings
 * are not there, and a failed read only leaves the time out.
 */
export async function loadTurnTimes(client: SupabaseClient) {
  const times = new Map<string, string>();
  try {
    const read = await client.rpc("my_assignment_calendar");
    const rows = z.array(calendarAssignment).safeParse(read.data);
    if (read.error || !rows.success) return times;
    // The read is already upcoming only: no date to filter here.
    for (const meeting of participationMeetings(rows.data, "", (at) => at))
      times.set(
        meeting.id,
        timeLabel(
          meeting.turnStartsAt ?? meeting.startsAt,
          "America/Argentina/Buenos_Aires",
        ),
      );
  } catch {
    // Without the calendar the cards say the day alone.
  }
  return times;
}
