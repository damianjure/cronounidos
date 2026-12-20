import { loadMeetingAsks } from "@/lib/availability/asks";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { calendarAssignment } from "./calendar/ics";
import {
  confirmationMeetingList,
  confirmationSnapshot,
  isWaiting,
  type ConfirmationRow,
} from "./confirmations/model";
import { argentinaDate } from "./schedule-list";
import { groupRowsByDay } from "./action-history";

/**
 * «Responder» of the Bandeja reads these: the viewer's own assignments and the
 * pending counts of dates and feedback. Nothing here changes data or
 * permissions: the pages and the database still enforce access.
 */
export type ConfirmMeeting = {
  meetingId: string;
  title: string;
  date: string;
  /** Rows of this meeting that belong to the viewer's own person. */
  own: ConfirmationRow[];
  /** True when the viewer can also answer for other people in this meeting. */
  managesOthers: boolean;
};

export type LiveProposal = {
  id: string;
  meeting_title: string;
  team_name: string;
  role_name: string;
  original_name: string;
};

/**
 * The viewer's own assignments, one entry per upcoming meeting (plus the one
 * a link asked for, even if it is past). A meeting whose read fails is left
 * out instead of breaking the screen.
 */
export async function loadConfirmar(
  client: SupabaseClient,
  orgId: string,
  userId: string,
  requestedMeeting?: string,
): Promise<{
  ownPersonId: string | null;
  meetings: ConfirmMeeting[];
  proposals: LiveProposal[];
  failed: boolean;
  proposalsFailed: boolean;
}> {
  const [list, proposalsResult, profile] = await Promise.all([
    client.rpc("confirmation_meetings", { p_org: orgId }),
    client.rpc("my_live_replacement_proposals"),
    client
      .from("profiles")
      .select("person_id")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
  const proposals = (
    Array.isArray(proposalsResult.data) ? proposalsResult.data : []
  ) as LiveProposal[];
  const proposalsFailed =
    !!proposalsResult.error || !Array.isArray(proposalsResult.data);
  const ownPersonId = (profile.data?.person_id as string | null) ?? null;
  const parsedList = confirmationMeetingList.safeParse(list.data);
  if (list.error || !parsedList.success)
    return {
      ownPersonId,
      meetings: [],
      proposals,
      failed: true,
      proposalsFailed,
    };
  const today = argentinaDate();
  const upcoming = parsedList.data.filter(
    (m) => m.date >= today || m.id === requestedMeeting,
  );
  const snapshots: (z.infer<typeof confirmationSnapshot> | null)[] = [];
  // Keep the previous maximum of eight simultaneous snapshot reads.
  for (let i = 0; i < upcoming.length; i += 8) {
    snapshots.push(
      ...(await Promise.all(
        upcoming.slice(i, i + 8).map(async (meeting) => {
          const response = await client.rpc("get_meeting_confirmations", {
            p_meeting: meeting.id,
          });
          const parsed = confirmationSnapshot.safeParse(response.data);
          if (response.error || !parsed.success) return null;
          return parsed.data;
        }),
      )),
    );
  }
  // confirmation_meetings returns at most 100 rows, upcoming meetings first:
  // omitted rows can only be upcoming when 100 or more upcoming ones came back.
  const upcomingCount = parsedList.data.filter((m) => m.date >= today).length;
  let failed = upcomingCount >= 100;
  const meetings: ConfirmMeeting[] = [];
  snapshots.forEach((snapshot) => {
    if (!snapshot) {
      failed = true;
      return;
    }
    const own = snapshot.assignments.filter((a) => a.personId === ownPersonId);
    const managesOthers = snapshot.assignments.some(
      (a) => a.personId !== ownPersonId,
    );
    if (own.length === 0 && !managesOthers) return;
    meetings.push({
      meetingId: snapshot.meetingId,
      title: snapshot.title,
      date: snapshot.date,
      own,
      managesOthers,
    });
  });
  return { ownPersonId, meetings, proposals, failed, proposalsFailed };
}

/**
 * The same turns for a screen that only counts them (Inicio), taken from the
 * viewer's own calendar it already read: no snapshot per meeting. The calendar
 * leaves out what was declined and carries no person, history nor notes, so
 * never draw answer cards from this.
 */
export async function loadTurnsToCount(
  client: SupabaseClient,
  calendar: PromiseLike<{ data: unknown; error: unknown }>,
): ReturnType<typeof loadConfirmar> {
  const [read, proposals] = await Promise.all([
    calendar,
    client.rpc("my_live_replacement_proposals"),
  ]);
  const rows = z.array(calendarAssignment).safeParse(read.data);
  const failed = !!read.error || !rows.success;
  const meetings = new Map<string, ConfirmMeeting>();
  for (const row of failed ? [] : rows.data) {
    const meeting = meetings.get(row.meeting_id) ?? {
      meetingId: row.meeting_id,
      title: row.title,
      date: argentinaDate(new Date(row.starts_at)),
      own: [],
      managesOthers: false,
    };
    meeting.own.push({
      id: row.assignment_id,
      status: row.status,
      respondedAt: null,
      personId: "",
      personName: "",
      teamName: row.team,
      roleName: row.role,
      activity: row.activity ?? "",
      history: [],
    });
    meetings.set(row.meeting_id, meeting);
  }
  return {
    ownPersonId: null,
    meetings: [...meetings.values()],
    proposals: (Array.isArray(proposals.data)
      ? proposals.data
      : []) as LiveProposal[],
    failed,
    proposalsFailed: !!proposals.error || !Array.isArray(proposals.data),
  };
}

/**
 * A meeting card is pending while any of the viewer's rows still waits. «Aún no
 * lo sé» keeps it here (and in the number on the bar): it is not an answer yet.
 */
export const isPendingCard = (meeting: ConfirmMeeting) =>
  meeting.own.some((row) => isWaiting(row.status));

/** Meeting cards cut by the meeting's day («Hoy», «Ayer», then the date), in
 * their order. The date is a Buenos Aires day, read at noon so it never slips
 * to the day before. */
export const meetingsByDay = (meetings: ConfirmMeeting[], now = Date.now()) =>
  groupRowsByDay(meetings, (m) => `${m.date}T12:00:00-03:00`, now);

/** Answered cards: the viewer has an answer on every row, even a «no puedo». */
export const isAnsweredCard = (meeting: ConfirmMeeting) =>
  meeting.own.length > 0 && !isPendingCard(meeting);

const availabilityRows = z.array(
  z.object({
    answer: z.enum(["can", "cannot", "pending"]),
    auto_absence: z.boolean(),
  }),
);

/** Dates still waiting for an answer (an absence already loaded counts as answered). */
export async function loadDisponibilidadPending(
  client: SupabaseClient,
): Promise<number | null> {
  const [read, asks] = await Promise.all([
    client.rpc("list_my_availability_requests"),
    loadMeetingAsks(client),
  ]);
  const parsed = availabilityRows.safeParse(read.data);
  if (read.error || !parsed.success || !asks) return null;
  return (
    parsed.data.filter((r) => r.answer === "pending" && !r.auto_absence)
      .length + asks.filter((a) => a.answer === "pending").length
  );
}
