import type { SupabaseClient } from "@supabase/supabase-js";

export const REPEATED_BASE_MESSAGE =
  "Ya hay una reunión habitual con ese nombre, días y hora.";

/**
 * No index forbids two identical habitual meetings, so the app does. Keeping
 * data that is already repeated stays allowed; a failed read blocks nothing.
 */
export async function isRepeatedBase(
  client: SupabaseClient,
  orgId: string,
  input: {
    id: string;
    team: string;
    name: string;
    weekdays: number[];
    start: string;
  },
) {
  const { data, error } = await client
    .from("meeting_bases")
    .select("id,name,team_id,weekdays,start_local_time,archived_at")
    .eq("org_id", orgId);
  if (error) return false;
  const days = (list: number[]) => [...new Set(list)].sort().join();
  const same = (
    (data ?? []) as {
      id: string;
      name: string;
      team_id: string | null;
      weekdays: number[];
      start_local_time: string;
      archived_at: string | null;
    }[]
  ).filter(
    (row) =>
      !row.archived_at &&
      (row.team_id ?? "") === input.team &&
      row.name.trim().toLocaleLowerCase("es") ===
        input.name.toLocaleLowerCase("es") &&
      days(row.weekdays) === days(input.weekdays) &&
      String(row.start_local_time).slice(0, 5) === input.start,
  );
  return same.length > 0 && !same.some((row) => row.id === input.id);
}
