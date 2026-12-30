import { z } from "zod";
import type { OnceRpc } from "@/lib/once-rpc";
import { staffing } from "@/lib/staffing/model";

/** Posts left in a running meeting whose replacement this person chooses. */
const stepDowns = z.array(
  z
    .object({
      id: z.uuid(),
      assignment_id: z.uuid(),
      meeting_id: z.uuid(),
      title: z.string(),
      team_id: z.uuid(),
      team_name: z.string(),
      role_name: z.string(),
      person_name: z.string(),
    })
    .transform((row) => ({
      id: row.id,
      assignmentId: row.assignment_id,
      meetingId: row.meeting_id,
      title: row.title,
      teamId: row.team_id,
      teamName: row.team_name,
      roleName: row.role_name,
      personName: row.person_name,
    })),
);
export type StepDown = z.infer<typeof stepDowns>[number];

/** Throws when it cannot be read, so each caller says what is missing. */
export async function loadStepDowns(
  rpc: OnceRpc,
  orgId: string,
): Promise<StepDown[]> {
  const read = await rpc("live_replacements_to_choose", { p_org: orgId });
  if (read.error) throw new Error("step-downs");
  return stepDowns.parse(read.data ?? []);
}

/**
 * Whether the post left live is one of the required ones, found by its
 * assignment. `false` when it cannot be known: the open post stays listed.
 */
export async function leftRequiredPost(
  rpc: OnceRpc,
  step: StepDown,
): Promise<boolean> {
  try {
    const read = await rpc("get_meeting_staffing", {
      p_meeting: step.meetingId,
    });
    const view = staffing.safeParse(read.error ? null : read.data);
    if (!view.success) return false;
    const post = view.data.teams
      .flatMap((team) => team.positions)
      .find((p) => p.assignment?.id === step.assignmentId);
    return !!post && post.priority !== "optional";
  } catch {
    return false;
  }
}
