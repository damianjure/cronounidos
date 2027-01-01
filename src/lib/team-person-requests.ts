import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const REQUEST_STATUS_LABEL: Record<string, string> = {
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
  /** Where the invitation goes once confirmed. */
  email: z.string().nullable().default(null),
  /** Someone already in the directory, not a new person. */
  existing: z.boolean().default(false),
  /** Who answers; null is Admin (nobody leads the team with an account). */
  confirmer: z.string().nullable().default(null),
  invitationRetry: z.boolean().default(false),
});
export type TeamPersonRequestRow = z.infer<typeof rowSchema> & {
  /** Whole days since it was asked; computed on the server. */
  waitingDays: number;
};
export type TeamPersonRequestData = {
  rows: TeamPersonRequestRow[];
  error: string | null;
};

export function personRequestNeedsAttention(
  row: TeamPersonRequestRow,
): boolean {
  return (
    !row.mine &&
    (row.status === "pending" ||
      (row.status === "accepted" && row.invitationRetry))
  );
}

const since = (days: number) =>
  days < 1 ? "hoy" : `hace ${days} ${days === 1 ? "día" : "días"}`;

/** The state line a requester reads: what happened and, if anything, why. */
export function requestStateText(row: TeamPersonRequestRow): string {
  if (row.status === "pending")
    return `Esperando a ${row.confirmer ?? "Admin"} · ${since(row.waitingDays)}`;
  if (row.status === "cancelled" && row.void)
    // Someone leads the team now: it may be who asked, who then adds directly.
    return row.confirmer
      ? "Sin efecto: ya no hacía falta confirmarlo."
      : `Sin efecto: ${row.teamName} ya no tiene Responsable.`;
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
        error: "No se pudieron cargar los pedidos de alta. Reintentá.",
      };
    const now = Date.now();
    return {
      rows: parsed.data.map((row) => ({
        ...row,
        waitingDays: Math.max(
          0,
          Math.floor((now - Date.parse(row.requestedAt)) / 86_400_000),
        ),
      })),
      error: null,
    };
  } catch {
    return {
      rows: [],
      error: "No se pudieron cargar los pedidos de alta. Reintentá.",
    };
  }
}
