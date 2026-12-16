import { z } from "zod";
import { missingItems, type MissingItem } from "@/lib/meeting-missing";
import { listFilters } from "@/lib/schedule-list";
import type { ApprovedAccess } from "@/lib/staffing/board";
import { staffing } from "@/lib/staffing/model";

const taskRows = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    team_id: z.string(),
    due_date: z.string().nullable(),
    required: z.boolean(),
    done: z.boolean(),
  }),
);
const teamRows = z.array(z.object({ id: z.string(), name: z.string() }));

/** Null when the posts or the tasks could not be read: never «nothing missing». */
export async function loadMissing(
  access: Pick<ApprovedAccess, "client" | "orgId">,
  meetingId: string,
  volver: "inicio" | "reunion",
  /** The same `get_meeting_staffing` read when the caller already started it. */
  staffingRead?: PromiseLike<{ data: unknown; error: unknown }>,
): Promise<MissingItem[] | null> {
  try {
    const [posts, tasks, teams] = await Promise.all([
      staffingRead ??
        access.client.rpc("get_meeting_staffing", { p_meeting: meetingId }),
      access.client
        .from("area_tasks")
        .select("id,title,team_id,due_date,required,done")
        .eq("meeting_id", meetingId)
        .eq("status", "active"),
      access.client.from("teams").select("id,name").eq("org_id", access.orgId),
    ]);
    const view = staffing.safeParse(posts.error ? null : posts.data);
    const rows = taskRows.safeParse(tasks.error ? null : tasks.data);
    if (!view.success || !rows.success) return null;
    const names = teamRows.safeParse(teams.error ? [] : teams.data);
    return missingItems({
      meetingId,
      view: view.data,
      tasks: rows.data,
      teams: new Map((names.data ?? []).map((t) => [t.id, t.name])),
      volver,
      today: listFilters({}).today,
    });
  } catch {
    return null;
  }
}
