import "server-only";
import { z } from "zod";
import type { accessContext } from "@/lib/auth";
import { absenceRows } from "@/lib/availability/absences";
import { firstAskableDay } from "@/lib/availability/dates";
import { permissionRpc } from "@/lib/permission-rpc";
import { readAll } from "@/lib/read-all";
import { argentinaDate } from "@/lib/schedule-list";
import { loadServed } from "@/lib/staffing/served";
import { nextDates, remindable, whoCan, type WhoCan } from "@/lib/team-desk";

type Access = Extract<
  Awaited<ReturnType<typeof accessContext>>,
  { state: "approved" }
>;

export type TeamDesk = {
  /** Null: this person cannot ask that team (only the route says so). */
  who: WhoCan | "failed" | null;
  remind: { dates: string[]; count: number } | null;
};

const teams = z.array(z.object({ teamId: z.uuid() }));
const askable = z.array(z.object({ person_id: z.uuid(), name: z.string() }));
const asked = z.array(
  z.object({
    person_id: z.uuid(),
    date: z.string(),
    answer: z.string(),
    assigned: z.boolean(),
    has_account: z.boolean().default(true),
  }),
);
const offeredRows = z.array(z.object({ person_id: z.uuid(), day: z.string() }));
const changedRows = z.array(z.object({ date: z.string() }));

/** Meeting dates ahead where the team takes part; null when unread. */
async function teamDates(access: Access, teamId: string, after: string) {
  const meetings = await access.client
    .from("meetings")
    .select("id,date")
    .eq("org_id", access.orgId)
    // A rehearsal is not a date to serve, and would take a place of the twelve.
    .is("owner_team_id", null)
    .gt("date", after)
    .in("status", ["draft", "published"])
    .order("date")
    .limit(12);
  if (meetings.error) return null;
  const ids = (meetings.data ?? []).map((m) => m.id as string);
  if (!ids.length) return [];
  const reads = await Promise.all(
    ["meeting_teams", "meeting_required_positions"].map((table) =>
      access.client
        .from(table)
        .select("meeting_id")
        .eq("team_id", teamId)
        .in("meeting_id", ids),
    ),
  );
  if (reads.some((r) => r.error)) return null;
  const own = new Set(
    reads.flatMap((r) => (r.data ?? []).map((x) => x.meeting_id as string)),
  );
  return (meetings.data ?? [])
    .filter((m) => own.has(m.id as string))
    .map((m) => m.date as string);
}

/**
 * «Quién puede» and the reminder of one team, from the readers of its
 * availability page. `null`: this person cannot ask that team.
 */
export async function loadTeamDesk(
  access: Access,
  teamId: string,
  after: string,
): Promise<TeamDesk | null> {
  const list = await access.client.rpc("list_askable_teams", {
    p_org: access.orgId,
  });
  const listed = teams.safeParse(list.data);
  // Unread is not «not theirs»: the table says it failed instead of leaving.
  if (list.error || !listed.success) return { who: "failed", remind: null };
  if (!listed.data.some((t) => t.teamId === teamId)) return null;
  const today = argentinaDate();
  const from = after > firstAskableDay() ? after : firstAskableDay();
  const rpc = (name: string) => access.client.rpc(name, { p_team: teamId });
  const [
    people,
    answers,
    offered,
    absences,
    changed,
    meetingDates,
    served,
    assigns,
  ] = await Promise.all([
    rpc("team_askable_people"),
    readAll(
      () =>
        access.client.rpc("team_availability", {
          p_team: teamId,
          p_dates: null,
        }),
      ["date", "name", "person_id"],
    ),
    rpc("team_offered_days"),
    rpc("team_absences"),
    rpc("team_asked_days"),
    teamDates(access, teamId, from),
    loadServed(access.client, [teamId], today),
    // Without it the reader sees nobody's assignments, and the empty answer
    // would count everybody as «0 veces».
    permissionRpc(access.client, "has_permission", {
      p_org: access.orgId,
      p_permission: "assign",
      p_team: teamId,
    }),
  ]);
  const p = askable.safeParse(people.data);
  const a = asked.safeParse(answers.data);
  const o = offeredRows.safeParse(offered.data);
  const x = absenceRows.safeParse(absences.data);
  const c = changedRows.safeParse(changed.data);
  const moved = new Set((c.success ? c.data : []).map((d) => d.date));
  const remind = a.success && !answers.error ? remindable(a.data, moved) : null;
  // A missing source would turn a «no puede» or a «puede» into «sin preguntar».
  if (
    !p.success ||
    !a.success ||
    answers.error ||
    !o.success ||
    !x.success ||
    !meetingDates
  )
    return { who: "failed", remind };
  return {
    who: whoCan({
      dates: nextDates([...meetingDates, ...a.data.map((r) => r.date)], from),
      people: p.data,
      answers: a.data.filter((r) => !moved.has(r.date)),
      offered: o.data,
      absences: x.data,
      times:
        assigns.data === true ? (served?.get(teamId)?.recent ?? null) : null,
    }),
    remind,
  };
}
