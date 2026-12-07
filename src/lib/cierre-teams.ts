import { z } from "zod";
import {
  readAttendanceTeams,
  readTeamAttendance,
} from "@/lib/cierre-participation";
import { readCierreSection } from "@/lib/cierre-read";
import type { ApprovedAccess } from "@/lib/staffing/board";
import { staffing } from "@/lib/staffing/model";

const staffingTeam = staffing.shape.teams.element;
const staffingPosition = staffingTeam.shape.positions.element;
const positions = z.object({
  teams: z.array(
    staffingTeam.pick({ id: true }).extend({
      positions: z.array(
        staffingPosition.pick({ id: true, role: true, priority: true }).extend({
          assignment: staffingPosition.shape.assignment
            .unwrap()
            .pick({ personId: true, personName: true, status: true })
            .nullable(),
        }),
      ),
    }),
  ),
});
const prep = z.object({
  tasks: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      required: z.boolean(),
      done: z.boolean(),
      assignees: z.array(z.object({ responsible: z.boolean() })),
    }),
  ),
});

export async function readCierreTeams(
  access: ApprovedAccess,
  id: string,
  options: { finished: boolean; full: boolean; teamIds?: string[] },
) {
  const { finished, full, teamIds } = options;
  const [directory, board] = await Promise.all([
    readAttendanceTeams(access, teamIds),
    full
      ? readCierreSection(
          () => access.client.rpc("get_meeting_staffing", { p_meeting: id }),
          positions,
        )
      : null,
  ]);
  const visible =
    directory.kind === "loaded"
      ? directory.data.filter((team) => !teamIds || teamIds.includes(team.id))
      : [];
  const positionsByTeam = new Map(
    board?.kind === "loaded"
      ? board.data.teams.map((t) => [t.id, t.positions] as const)
      : [],
  );
  const teams = await Promise.all(
    visible.map(async (team) => {
      const [tasks, attendance] = await Promise.all([
        full
          ? readCierreSection(
              () =>
                access.client.rpc("list_area_prep", {
                  p_meeting: id,
                  p_team: team.id,
                }),
              prep,
            )
          : null,
        finished ? readTeamAttendance(access, id, team.id) : null,
      ]);
      return {
        ...team,
        positions: positionsByTeam.get(team.id) ?? [],
        tasks,
        attendance,
      };
    }),
  );
  return {
    teams,
    directoryFailed: directory.kind === "failure",
    positionsFailed: board?.kind === "failure",
  };
}

export type CierreTeamsData = Awaited<ReturnType<typeof readCierreTeams>>;
