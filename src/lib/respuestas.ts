import { loadMeetingAsks } from "@/lib/availability/asks";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  confirmationMeetingList,
  confirmationSnapshot,
  isWaiting,
  type ConfirmationRow,
} from "./confirmations/model";
import { ownFeedbackRequests } from "./feedback/model";
import { argentinaDate } from "./schedule-list";
import { groupRowsByDay } from "./action-history";

/**
 * «Respuestas»: one screen with the three things a person answers for
 * themselves. Nothing here changes data or permissions: every read is one the
 * three old pages already did, and the pages still enforce access.
 */
export const RESPUESTAS_TABS = [
  "confirmar",
  "disponibilidad",
  "feedback",
] as const;
export type RespuestasTab = (typeof RESPUESTAS_TABS)[number];

export const TAB_LABEL: Record<RespuestasTab, string> = {
  confirmar: "Confirmar",
  disponibilidad: "Disponibilidad",
  feedback: "Feedback",
};

export function parseTab(value: string | undefined): RespuestasTab | null {
  return (RESPUESTAS_TABS as readonly string[]).includes(value ?? "")
    ? (value as RespuestasTab)
    : null;
}

export type TabCounts = Partial<Record<RespuestasTab, number>>;

/** The first tab (in screen order) that has something to answer. */
export function firstTabWithPending(counts: TabCounts): RespuestasTab | null {
  return RESPUESTAS_TABS.find((tab) => (counts[tab] ?? 0) > 0) ?? null;
}

/** The sum shown for the bottom bar; unknown tabs count as zero. */
export const totalPending = (counts: TabCounts) =>
  RESPUESTAS_TABS.reduce((sum, tab) => sum + (counts[tab] ?? 0), 0);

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

/** Pending to answer here: meeting cards with a waiting row plus proposals. */
export const confirmarPending = (
  meetings: ConfirmMeeting[],
  proposals: LiveProposal[],
) => meetings.filter(isPendingCard).length + proposals.length;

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

/** Feedback requests not answered yet. */
export async function loadFeedbackPending(
  client: SupabaseClient,
  orgId: string,
): Promise<number | null> {
  const read = await client.rpc("my_feedback_requests", { p_org: orgId });
  const parsed = ownFeedbackRequests.safeParse(read.data);
  if (read.error || !parsed.success) return null;
  return parsed.data.filter((r) => r.submittedAt === null).length;
}
