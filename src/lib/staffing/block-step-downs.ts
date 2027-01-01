import type { SupabaseClient } from "@supabase/supabase-js";
import { confirmationSnapshot, leftWithTeam } from "@/lib/confirmations/model";
import type { OnceRpc } from "@/lib/once-rpc";
import { blockStaffing } from "@/lib/staffing/model";

export type BlockStepDown = {
  meetingId: string;
  teamId: string;
  personName: string;
  roleName: string;
  leftTeam: boolean;
};
type Found = { id: string; meeting_id: string; team_id: string | null };

/** This person may not read that meeting: nothing of theirs is missing. */
const forbidden = (error: unknown) =>
  (error as { code?: string } | null)?.code === "42501";

/**
 * Who cannot do an activity they were added to directly, without a post of the
 * team. `coverage_matrix` counts posts only, so these never reached «Responder».
 * One small read says which meetings have any; only those are asked in full.
 *
 * Two reads, as in «Personas»: what is published, where people answer, and the
 * draft, which keeps its own copy and knows who was already replaced.
 */
export async function loadBlockStepDowns(
  client: SupabaseClient,
  rpc: OnceRpc,
  orgId: string,
  meetingIds: string[],
  /** Teams this person covers; `null` is all. */
  scope: Set<string> | null,
): Promise<BlockStepDown[]> {
  const found = await client
    .from("assignments")
    .select("id,meeting_id,team_id")
    .eq("org_id", orgId)
    .eq("status", "unavailable")
    .is("position_id", null)
    .is("replaced_by_id", null)
    .in("meeting_id", meetingIds);
  if (found.error) throw new Error("assignments");
  const rows = (found.data ?? []) as Found[];
  const teamOf = new Map(rows.map((r) => [r.id, r.team_id]));
  const all = await Promise.all(
    [...new Set(rows.map((r) => r.meeting_id))].map(async (meetingId) => {
      const [draft, published] = await Promise.all([
        rpc("get_block_staffing", { p_meeting: meetingId }),
        rpc("get_meeting_confirmations", { p_meeting: meetingId }),
      ]);
      if (forbidden(draft.error)) return [];
      const people = blockStaffing.safeParse(draft.error ? null : draft.data);
      if (!people.success) throw new Error("block staffing");
      // A meeting never published has no answers to read.
      const answers = confirmationSnapshot.safeParse(
        published.error ? null : published.data,
      );
      const replaced = new Set(
        people.data.flatMap((p) => (p.replaces ?? []).map((old) => old.id)),
      );
      const open = [
        ...(answers.success ? answers.data.assignments : []).flatMap((a) =>
          a.status === "unavailable" && teamOf.has(a.id) && !replaced.has(a.id)
            ? [
                {
                  personId: a.personId,
                  teamId: teamOf.get(a.id) ?? null,
                  personName: a.personName,
                  roleName: a.roleName ?? "",
                  leftTeam: leftWithTeam(a),
                },
              ]
            : [],
        ),
        ...people.data.filter((p) => p.status === "unavailable"),
      ];
      const seen = new Set<string>();
      return open.flatMap((p): BlockStepDown[] => {
        const key = `${p.teamId}:${p.personId}`;
        if (!p.teamId || (scope && !scope.has(p.teamId)) || seen.has(key))
          return [];
        seen.add(key);
        return [
          {
            meetingId,
            teamId: p.teamId,
            personName: p.personName,
            roleName: p.roleName,
            leftTeam: !!p.leftTeam,
          },
        ];
      });
    }),
  );
  return all.flat();
}
