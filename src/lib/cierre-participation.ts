import { z } from "zod";
import { readCierreSection } from "@/lib/cierre-read";
import type { ApprovedAccess } from "@/lib/staffing/board";

export const participationState = z.enum(["worked", "partial", "not_worked"]);
export const participationTarget = z.enum(["participant", "guest"]);
export const participationNote = z.string().trim().max(200).optional();
export const participationLabel = {
  worked: "Trabajó",
  partial: "Participación parcial",
  not_worked: "No trabajó",
  unconfirmed: "Sin confirmar",
} as const;

const historyItem = z.object({
  from: participationState.nullable(),
  to: participationState,
  at: z.string(),
  by: z.string().nullable(),
  note: z.string().nullable(),
});
const attendance = z.object({
  name: z.string(),
  state: participationState.nullable(),
  effective: z.union([participationState, z.literal("unconfirmed")]),
  note: z.string().nullable(),
  setBy: z.string().nullable(),
  setAt: z.string().nullable(),
  history: z.array(historyItem).default([]),
});
const teamAttendance = attendance.extend({ personId: z.uuid() });
const nonTeamAttendance = attendance.extend({
  id: z.uuid(),
  blockKey: z.uuid(),
});
const nonTeam = z.object({
  participants: z.array(
    nonTeamAttendance.extend({ kind: z.enum(["person", "group"]) }),
  ),
  guests: z.array(nonTeamAttendance.extend({ kind: z.literal("guest") })),
});
const teams = z.array(z.object({ id: z.uuid(), name: z.string() }));

export type Attendance = z.infer<typeof attendance>;
export type TeamAttendance = z.infer<typeof teamAttendance>;
export type NonTeamAttendance = z.infer<typeof nonTeam>;

export function readAttendanceTeams(access: ApprovedAccess, ids?: string[]) {
  return readCierreSection(() => {
    const query = access.client
      .from("teams")
      .select("id,name")
      .eq("org_id", access.orgId);
    return (ids ? query.in("id", ids) : query).order("name");
  }, teams);
}

export function readTeamAttendance(
  access: ApprovedAccess,
  id: string,
  team: string,
) {
  return readCierreSection(
    () =>
      access.client.rpc("list_participation", { p_meeting: id, p_team: team }),
    z.array(teamAttendance),
  );
}

export function readNonTeamAttendance(access: ApprovedAccess, id: string) {
  return readCierreSection(
    () => access.client.rpc("list_non_team_participation", { p_meeting: id }),
    nonTeam,
  );
}
