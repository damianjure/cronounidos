import type { SupabaseClient } from "@supabase/supabase-js";
import { readAll } from "@/lib/read-all";
import { servedSummary } from "./assign-list";

type ServedMeeting = {
  id: string;
  date: string;
  assignments: {
    person_id: string;
    meeting_required_positions: { team_id: string };
  }[];
};
/** Per person: the last date they served and how many times in 30 days. */
export type Served = ReturnType<typeof servedSummary>;

/**
 * What each person of these teams served before `day`, from the confirmed
 * assignments the reader can already see (assign or confirm): it opens no
 * access. Null when it could not be read, so nobody is shown as «0 veces».
 */
export async function loadServed(
  client: SupabaseClient,
  teamIds: string[],
  day: string,
): Promise<Map<string, Served> | null> {
  if (!teamIds.length) return new Map();
  // Six months is enough to tell who has not served lately, and bounds the read.
  const since = new Date(Date.parse(day) - 183 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  // One read for every team, from the meetings of those months: asked from
  // `assignments`, the database checked who may see every assignment ever made
  // before looking at its date.
  const read = await readAll(
    () =>
      client
        .from("meetings")
        .select(
          "id,date,assignments!inner(person_id,meeting_required_positions!inner(team_id))",
        )
        .in("assignments.meeting_required_positions.team_id", teamIds)
        .eq("assignments.status", "confirmed")
        .is("assignments.replaced_by_id", null)
        // Nobody served in a meeting that did not take place.
        .neq("status", "cancelled")
        .gte("date", since)
        .lt("date", day),
    ["id"],
  );
  if (read.error || !read.data) return null;
  const rows = (read.data as unknown as ServedMeeting[]).flatMap(
    ({ assignments, ...meetings }) =>
      assignments.map((post) => ({ ...post, meetings })),
  );
  return new Map(
    teamIds.map((id) => [
      id,
      servedSummary(
        rows.filter((x) => x.meeting_required_positions.team_id === id),
        day,
      ),
    ]),
  );
}
