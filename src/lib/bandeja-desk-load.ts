import "server-only";
import type { accessContext } from "@/lib/auth";
import { replacements, type Replacement } from "@/lib/bandeja-desk";
import { readTurns } from "@/lib/service-desk";
import { loadPositionsBoard } from "@/lib/staffing/board";
import { missingPlaces, peoplePlaces } from "@/lib/staffing/people-places";

type Access = Extract<
  Awaited<ReturnType<typeof accessContext>>,
  { state: "approved" }
>;

export type GapPost = {
  positionId: string;
  role: string;
  personName: string;
  expected: string;
  status: string;
  respondedAt: string | null;
  /** What they wrote, when the reader can read it. */
  reason: string | null;
  /** Not the same as having written nothing. */
  reasonFailed: boolean;
  candidates: (Replacement & { noAccount: boolean })[];
};
export type GapDesk = {
  title: string;
  date: string;
  time: string | null;
  version: number;
  published: boolean;
  closed: boolean;
  teamName: string;
  unchecked: boolean;
  /** False: the team is seen but not assigned by this person. */
  canAssign: boolean;
  nobodyAsked: boolean;
  posts: GapPost[];
  /** Who cannot do an activity without a post: replaced in the meeting. */
  direct: { personName: string; activity: string; leftTeam: boolean }[];
};

/**
 * One team's holes of one meeting, from the same board the meeting's own
 * assignment sheet draws. `null`: not visible to this person.
 */
export async function loadGapDesk(
  access: Access,
  meetingId: string,
  teamId: string,
): Promise<GapDesk | null> {
  const [meeting, answers] = await Promise.all([
    access.client
      .from("meetings")
      .select("title,date,start_local_time,status")
      .eq("id", meetingId)
      .maybeSingle(),
    access.client.rpc("get_meeting_confirmations", { p_meeting: meetingId }),
  ]);
  if (meeting.error) throw new Error("meeting");
  if (!meeting.data) return null;
  const { title, date, start_local_time, status } = meeting.data as {
    title: string;
    date: string;
    start_local_time: string | null;
    status: string;
  };
  const board = await loadPositionsBoard(access, meetingId, date);
  const team = board?.view.teams.find((t) => t.id === teamId);
  if (!board || !team) return null;
  const rows = readTurns(answers);
  const canAssign = team.canAssign !== false;
  const noAccount =
    status === "published" ? board.withoutAccount(teamId) : new Map();
  return {
    title,
    date,
    time: start_local_time?.slice(0, 5) ?? null,
    version: board.view.version,
    published: status === "published",
    closed: Boolean(board.view.closed),
    teamName: team.name,
    unchecked: board.unchecked(teamId),
    canAssign,
    nobodyAsked: board.nobodyAsked(teamId),
    direct: missingPlaces(board, peoplePlaces(board, rows ?? [])).flatMap(
      (p) =>
        p.personName && !p.post && !p.takenBy && p.teamName === team.name
          ? {
              personName: p.personName,
              activity: p.title,
              leftTeam: !!p.leftTeam,
            }
          : [],
    ),
    posts: team.positions.flatMap((position) => {
      const holder = position.assignment;
      if (position.priority === "optional" || holder?.status !== "unavailable")
        return [];
      return {
        positionId: position.id,
        role: position.role,
        personName: holder.personName,
        expected: holder.id,
        status: holder.status,
        respondedAt: holder.respondedAt ?? null,
        reason: rows?.find((r) => r.id === holder.id)?.declineReason ?? null,
        reasonFailed: rows === null,
        candidates: canAssign
          ? replacements(board.assignGroups(teamId, position.id), (personId) =>
              board.availability(personId, teamId),
            ).map((c) => ({ ...c, noAccount: noAccount.has(c.id) }))
          : [],
      };
    }),
  };
}
