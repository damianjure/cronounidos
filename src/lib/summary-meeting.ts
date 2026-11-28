import { z } from "zod";
import { readCierreSection } from "@/lib/cierre-read";
import type { ApprovedAccess } from "@/lib/staffing/board";

const totals = z.object({
  total: z.number(),
  unassigned: z.number(),
  pending: z.number(),
  confirmed: z.number(),
  criticalUnassigned: z.number(),
});
const tasks = z.object({
  total: z.number(),
  required: z.number(),
  requiredDone: z.number(),
  unclaimed: z.number(),
});
const summary = z
  .object({
    meetingId: z.uuid(),
    title: z.string(),
    date: z.string(),
    status: z.string(),
    positions: totals,
    tasks,
    attention: z.array(
      z.object({
        kind: z.enum(["critical", "required", "task"]),
        label: z.string(),
      }),
    ),
    live: z.string().nullable(),
    scope: z.literal("team").optional(),
    teamIds: z.array(z.uuid()).optional(),
    recipients: z.number().optional(),
    assignedWithoutAccount: z.number().optional(),
    onPublicAgenda: z.boolean().optional(),
    closedBy: z.string().nullable().optional(),
  })
  .refine((s) => s.scope !== "team" || !!s.teamIds?.length);
export type MeetingSummaryData = z.infer<typeof summary>;

export function readMeetingSummary(access: ApprovedAccess, id: string) {
  return readCierreSection(
    () => access.client.rpc("meeting_summary", { p_meeting: id }),
    summary,
  );
}

export const summaryIsOver = (status: string) =>
  status === "finished" || status === "cancelled";

export async function readMissingParticipationLeads(
  access: ApprovedAccess,
  id: string,
) {
  const rows = await readCierreSection(
    () => access.client.rpc("participation_leads", { p_meeting: id }),
    z.array(z.object({ teamName: z.string(), chosen: z.boolean() })),
  );
  return rows.kind === "loaded"
    ? rows.data.filter((lead) => !lead.chosen).map((lead) => lead.teamName)
    : [];
}
