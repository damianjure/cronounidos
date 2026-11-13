import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
export type TeamRequestRow = {
  id: string;
  personName: string;
  teamName: string;
  note?: string;
};
export type TeamRequestInboxData = {
  rows: TeamRequestRow[];
  error: string | null;
};
const rowsSchema = z.array(
  z.object({ id: z.uuid(), personName: z.string(), teamName: z.string() }),
);
const noteSchema = z.array(z.object({ id: z.uuid(), note: z.string() }));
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
    // E16: the note is readable only by who may resolve the request; a failed
    // read of the notes never blocks the list.
    let notes = new Map<string, string>();
    try {
      const n = await client.rpc("team_join_request_notes", {
        p_org: orgId,
        p_team: teamId,
      });
      const parsedNotes = noteSchema.safeParse(n.error ? null : n.data);
      if (parsedNotes.success)
        notes = new Map(parsedNotes.data.map((x) => [x.id, x.note]));
    } catch {
      /* the list opens without notes */
    }
    return {
      rows: parsed.data.map((r) => {
        const note = notes.get(r.id);
        return note ? { ...r, note } : r;
      }),
      error: null,
    };
  } catch {
    return {
      rows: [],
      error: "No se pudieron cargar las solicitudes. Volvé a intentar.",
    };
  }
}
