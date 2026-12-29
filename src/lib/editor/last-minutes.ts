import "server-only";
import type { requireAccess } from "@/lib/auth";
import { readAll } from "@/lib/read-all";

type Client = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>["client"];

/** How many meetings back a type is looked for. */
const MEETINGS_BACK = 50;

/**
 * How long each activity type lasted in the last meeting that used it, by type
 * id: up to the day of this meeting, never counting itself, rehearsals,
 * parallel programs or cancelled meetings. Two reads whatever the number of
 * types, with the permissions of who edits. A failed one gives nothing: the
 * minutes start as always.
 */
export async function loadLastSeconds(
  client: Client,
  orgId: string,
  meetingId: string,
  day: string,
): Promise<Map<string, number>> {
  const last = new Map<string, number>();
  const meetings = await client
    .from("meetings")
    .select("published_revision_id,draft_revision_id")
    .eq("org_id", orgId)
    .neq("id", meetingId)
    .neq("status", "cancelled")
    .is("owner_team_id", null)
    .is("parent_meeting_id", null)
    .lte("date", day)
    .order("date", { ascending: false })
    .order("start_local_time", { ascending: false })
    .limit(MEETINGS_BACK);
  const revisions = (meetings.data ?? []).flatMap(
    (m) => (m.published_revision_id ?? m.draft_revision_id ?? []) as string,
  );
  if (meetings.error || !revisions.length) return last;
  const blocks = await readAll(
    () =>
      client
        .from("meeting_blocks")
        .select("revision_id,block_type_id,duration_seconds,sort_order")
        .in("revision_id", revisions)
        .not("block_type_id", "is", null)
        .gt("duration_seconds", 0),
    ["id"],
  );
  if (blocks.error) return last;
  const age = new Map(revisions.map((id, index) => [id, index]));
  const rows = (blocks.data ?? []) as {
    revision_id: string;
    block_type_id: string;
    duration_seconds: number;
    sort_order: number;
  }[];
  rows.sort(
    (a, b) =>
      age.get(a.revision_id)! - age.get(b.revision_id)! ||
      a.sort_order - b.sort_order,
  );
  for (const row of rows)
    if (!last.has(row.block_type_id))
      last.set(row.block_type_id, row.duration_seconds);
  return last;
}
