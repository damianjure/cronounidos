import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const REQUEST_STATUS_LABEL: Record<string, string> = {
  pending: "Esperando respuesta",
  accepted: "Aceptado",
  rejected: "Rechazado",
  expired: "Sin respuesta (venció)",
  cancelled: "Retirado",
};

const rowSchema = z.object({
  id: z.uuid(),
  teamId: z.uuid(),
  teamName: z.string(),
  personName: z.string(),
  note: z.string().nullable(),
  status: z.enum(["pending", "accepted", "rejected", "expired", "cancelled"]),
  void: z.boolean(),
  requestedByName: z.string(),
  mine: z.boolean(),
  requestedAt: z.string(),
  expiresAt: z.string(),
  decisionNote: z.string().nullable(),
  decidedAt: z.string().nullable(),
});
export type TeamPersonRequestRow = z.infer<typeof rowSchema>;
export type TeamPersonRequestData = {
  rows: TeamPersonRequestRow[];
  error: string | null;
};

/** The state line a requester reads: what happened and, if anything, why. */
export function requestStateText(row: TeamPersonRequestRow): string {
  if (row.status === "cancelled" && row.void)
    return `${row.teamName} ya no tiene Responsable: podés agregarla directo.`;
  const base = REQUEST_STATUS_LABEL[row.status] ?? row.status;
  return row.status === "rejected" && row.decisionNote
    ? `${base}: ${row.decisionNote}`
    : base;
}

/** Each role gets only its own rows: the database decides, not the screen. */
export async function loadTeamPersonRequests(
  client: SupabaseClient,
  orgId: string,
  teamId: string | null,
): Promise<TeamPersonRequestData> {
  try {
    const { data, error } = await client.rpc("list_team_person_requests", {
      p_org: orgId,
      p_team: teamId,
    });
    const parsed = z.array(rowSchema).safeParse(data ?? []);
    if (error || !parsed.success)
      return {
        rows: [],
        error: "No se pudieron cargar los pedidos de alta. Volvé a intentar.",
      };
    return { rows: parsed.data, error: null };
  } catch {
    return {
      rows: [],
      error: "No se pudieron cargar los pedidos de alta. Volvé a intentar.",
    };
  }
}
