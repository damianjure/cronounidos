import type { ApprovedAccess } from "@/lib/action-guards";
import { DB_ERRORS } from "@/lib/db-errors";
import { reasonLengthOk } from "@/lib/reason-length";

type Client = ApprovedAccess["client"];
export type JustifyError = { code?: string; message: string };

/** Registra el motivo de quien marcó el día como no disponible (RPC). */
export async function justifyUnavailableAssignment(
  client: Client,
  meetingId: string,
  personId: string,
  reason: string,
): Promise<JustifyError | null> {
  const { error } = await client.rpc("justify_unavailable_assignment", {
    p_meeting: meetingId,
    p_person: personId,
    p_reason: reason,
  });
  return error ? { code: error.code, message: error.message } : null;
}

/**
 * Motivo escrito en un formulario: vacío no hace nada; fuera de largo es
 * «Invalid reason»; si no, se registra antes de asignar.
 */
export async function justifyIfGiven(
  client: Client,
  meetingId: string,
  personId: string,
  rawReason: unknown,
): Promise<JustifyError | null> {
  const reason = String(rawReason ?? "").trim();
  if (!reason) return null;
  if (!reasonLengthOk(reason))
    return { code: DB_ERRORS.invalidReason.code, message: "Invalid reason" };
  return justifyUnavailableAssignment(client, meetingId, personId, reason);
}
