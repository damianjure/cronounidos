import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
export type TeamRequestRow = {
  id: string;
  personName: string;
  teamName: string;
};
export type TeamRequestInboxData = {
  rows: TeamRequestRow[];
  error: string | null;
};
const rowsSchema = z.array(
  z.object({ id: z.uuid(), personName: z.string(), teamName: z.string() }),
);
/** Only request labels, not the general people directory. The RPC enforces
 * manager scope even when the optional team filter is absent or tampered with.
 */
export async function loadTeamRequestInbox(
  client: SupabaseClient,
  orgId: string,
  teamId: string | null,
): Promise<TeamRequestInboxData> {
  try {
    const { data, error } = await client.rpc("list_team_join_requests", {
      p_org: orgId,
      p_team: teamId,
    });
    const parsed = rowsSchema.safeParse(data);
    if (error || !parsed.success)
      return {
        rows: [],
        error: "No se pudieron cargar las solicitudes. Volvé a intentar.",
      };
    return { rows: parsed.data, error: null };
  } catch {
    return {
      rows: [],
      error: "No se pudieron cargar las solicitudes. Volvé a intentar.",
    };
  }
}
