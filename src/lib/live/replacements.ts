import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { isDbError } from "@/lib/db-errors";
import { staffing } from "@/lib/staffing/model";

const replacementStatus = z.enum(["needed", "proposed", "accepted"]);
const requests = z.array(
  z.object({
    team_id: z.uuid(),
    position_id: z.uuid(),
    status: replacementStatus,
    manual: z.boolean(),
  }),
);

export type LiveReplacementStatus = z.infer<typeof replacementStatus>;
export type LiveReplacementSummary = {
  positionId: string;
  team: string;
  position: string;
  status: LiveReplacementStatus;
  manual: boolean;
};

export function liveReplacementLabel(
  status: LiveReplacementStatus,
  manual: boolean,
) {
  if (status === "needed") return "Necesita reemplazo";
  if (status === "proposed") return "Propuesta pendiente";
  return manual ? "Reemplazo registrado a mano" : "Reemplazo aceptado";
}

export function showsLiveReplacements(status: string) {
  return status === "running" || status === "interrupted";
}

export async function loadLiveReplacements(
  client: SupabaseClient,
  meetingId: string,
): Promise<LiveReplacementSummary[] | null> {
  const { data, error } = await client
    .from("live_replacements")
    .select("team_id,position_id,status,manual")
    .eq("meeting_id", meetingId)
    .in("status", replacementStatus.options)
    .order("requested_at", { ascending: false })
    .order("id", { ascending: false });
  const rows = requests.safeParse(data);
  if (isDbError(error, "forbidden")) return [];
  if (error || !rows.success) return null;
  if (!rows.data.length) return [];

  // RLS also lets the original and proposed people see their own request.
  // The staffing RPC lists only the teams with both assign and read_people.
  const managed = await client.rpc("get_meeting_staffing", {
    p_meeting: meetingId,
  });
  const view = staffing.safeParse(managed.data);
  if (isDbError(managed.error, "forbidden")) return [];
  if (managed.error || !view.success) return null;
  if (view.data.closed) return [];

  const positions = new Map(
    view.data.teams.flatMap((team) =>
      team.positions.map(
        (position) =>
          [
            position.id,
            {
              teamId: team.id,
              team: team.name,
              position: `${position.role} #${position.index}`,
            },
          ] as const,
      ),
    ),
  );
  const latest = new Map<string, LiveReplacementSummary>();
  for (const row of rows.data) {
    const position = positions.get(row.position_id);
    if (
      !position ||
      position.teamId !== row.team_id ||
      latest.has(row.position_id)
    )
      continue;
    latest.set(row.position_id, {
      positionId: row.position_id,
      team: position.team,
      position: position.position,
      status: row.status,
      manual: row.manual,
    });
  }
  return [...latest.values()];
}
