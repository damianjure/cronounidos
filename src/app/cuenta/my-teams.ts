import type { SupabaseClient } from "@supabase/supabase-js";

// The names of the teams one person belongs to (their own team_memberships
// rows, read under the caller's RLS). Degrades to «nothing» on any failure:
// the account page never turns into an error page for this line.
export async function fetchMyTeamNames(
  client: SupabaseClient,
  personId: string | null | undefined,
): Promise<string[]> {
  if (!personId) return [];
  try {
    const memberships = await client
      .from("team_memberships")
      .select("team_id")
      .eq("person_id", personId);
    const ids = (memberships.data ?? []).map((m) => m.team_id as string);
    if (memberships.error || ids.length === 0) return [];
    const teams = await client
      .from("teams")
      .select("id,name")
      .in("id", ids)
      .eq("active", true);
    if (teams.error) return [];
    return (teams.data ?? []).map((t) => t.name as string);
  } catch {
    return [];
  }
}
