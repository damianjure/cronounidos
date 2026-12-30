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
const toAnswerSchema = z.array(
  z.object({
    id: z.uuid(),
    personName: z.string(),
    teamId: z.uuid(),
    teamName: z.string(),
    /** The Responsable who asked for this person; null when they asked. */
    askedBy: z.string().nullable(),
    note: z.string().nullable(),
  }),
);
export type JoinRequestToAnswer = z.infer<typeof toAnswerSchema>[number];
/** The requests that wait for this person's word (Bandeja › Responder). The
 * database decides which: their teams, and those nobody leads for Admin. */
export async function loadJoinRequestsToAnswer(
  client: SupabaseClient,
  orgId: string,
): Promise<{ rows: JoinRequestToAnswer[]; error: boolean }> {
  try {
    const { data, error } = await client.rpc("join_requests_to_answer", {
      p_org: orgId,
    });
    const parsed = toAnswerSchema.safeParse(data);
    return error || !parsed.success
      ? { rows: [], error: true }
      : { rows: parsed.data, error: false };
  } catch {
    return { rows: [], error: true };
  }
}
const noteSchema = z.array(z.object({ id: z.uuid(), note: z.string() }));
/** Only request labels, not the general people directory. The RPC enforces
 * manager scope even when the optional team filter is absent or tampered with.
 */
export async function loadTeamRequestInbox(
  client: SupabaseClient,
  orgId: string,
  teamId: string | null,
): Promise<TeamRequestInboxData> {
  // Asked next to the list, not after it: same scope, checked by the database.
  const noteRead = Promise.resolve(
    client.rpc("team_join_request_notes", { p_org: orgId, p_team: teamId }),
  ).catch(() => null);
  try {
    const { data, error } = await client.rpc("list_team_join_requests", {
      p_org: orgId,
      p_team: teamId,
    });
    const parsed = rowsSchema.safeParse(data);
    if (error || !parsed.success)
      return {
        rows: [],
        error: "No se pudieron cargar las solicitudes. Reintentá.",
      };
    // E16: the note is readable only by who may resolve the request; a failed
    // read of the notes never blocks the list.
    const n = await noteRead;
    const parsedNotes = noteSchema.safeParse(!n || n.error ? null : n.data);
    const notes = new Map(
      parsedNotes.success ? parsedNotes.data.map((x) => [x.id, x.note]) : [],
    );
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
      error: "No se pudieron cargar las solicitudes. Reintentá.",
    };
  }
}
