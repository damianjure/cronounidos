"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";

export type TeamPersonRequestState = { error?: string; success?: string };

const refresh = () => {
  revalidatePath("/personas");
  revalidatePath("/mi-area/equipo");
};
const noAccount = "Necesitás una cuenta aprobada.";

function failure(error: DbErrorLike | undefined, fallback: string) {
  if (isDbError(error, "teamWithoutResponsible"))
    return "Ese equipo no tiene Responsable: agregá a la persona directo.";
  if (isDbError(error, "requestAlreadyExists"))
    return "Ya hay un pedido pendiente para esa persona en ese equipo.";
  if (isDbError(error, "tooManyPendingRequests"))
    return "Tenés demasiados pedidos pendientes. Esperá respuestas o retirá alguno.";
  if (isDbError(error, "duplicate"))
    return "Ya hay una persona con ese nombre. Si es otra, usá «Es otra persona».";
  if (isDbError(error, "forbidden")) return "No tenés permiso para esto.";
  return fallback;
}

export async function requestTeamPerson(
  _previous: TeamPersonRequestState,
  form: FormData,
): Promise<TeamPersonRequestState> {
  const a = await requireAccess();
  if (a.state !== "approved") return { error: noAccount };
  const parsed = z
    .object({
      team: z.uuid(),
      first: z.string().trim().min(1).max(100),
      last: z.string().trim().min(1).max(100),
      note: z.string().trim().max(500),
      request: z.uuid(),
    })
    .safeParse({
      team: form.get("team"),
      first: form.get("first"),
      last: form.get("last"),
      note: form.get("note") ?? "",
      request: form.get("request"),
    });
  if (!parsed.success)
    return { error: "Elegí el equipo y escribí nombre y apellido." };
  try {
    const { error } = await a.client.rpc("request_team_person", {
      p_org: a.orgId,
      p_team: parsed.data.team,
      p_first: parsed.data.first,
      p_last: parsed.data.last,
      p_note: parsed.data.note || null,
      p_request: parsed.data.request,
    });
    if (error)
      return {
        error: failure(
          error,
          "No se envió el pedido. Tus datos siguen acá. Reintentá.",
        ),
      };
  } catch {
    return { error: "No se envió el pedido. Revisá la conexión y reintentá." };
  }
  refresh();
  return {
    success: "Pedido enviado. Te avisamos cuando responda.",
  };
}

export async function cancelTeamPersonRequest(
  _previous: TeamPersonRequestState,
  form: FormData,
): Promise<TeamPersonRequestState> {
  const a = await requireAccess();
  if (a.state !== "approved") return { error: noAccount };
  const id = z.uuid().safeParse(form.get("request"));
  if (!id.success)
    return { error: "El pedido no es válido. Actualizá la página." };
  try {
    const { error } = await a.client.rpc("cancel_team_person_request", {
      p_request: id.data,
    });
    if (error)
      return {
        error: failure(
          error,
          "No se pudo retirar. Puede que ya tenga respuesta. Actualizá la página.",
        ),
      };
  } catch {
    return { error: "No se pudo retirar. Volvé a intentar." };
  }
  refresh();
  return { success: "Pedido retirado." };
}

export async function resolveTeamPersonRequest(
  _previous: TeamPersonRequestState,
  form: FormData,
): Promise<TeamPersonRequestState> {
  const a = await requireAccess();
  if (a.state !== "approved") return { error: noAccount };
  const parsed = z
    .object({
      request: z.uuid(),
      decision: z.enum(["accept", "reject", "accept-duplicate"]),
      note: z.string().trim().max(200),
    })
    .safeParse({
      request: form.get("request"),
      decision: form.get("decision"),
      note: form.get("note") ?? "",
    });
  if (!parsed.success)
    return { error: "El pedido no es válido. Actualizá la página." };
  const accept = parsed.data.decision !== "reject";
  try {
    const { data, error } = await a.client.rpc("resolve_team_person_request", {
      p_request: parsed.data.request,
      p_accept: accept,
      p_note: parsed.data.note || null,
      p_allow_duplicate: parsed.data.decision === "accept-duplicate",
    });
    if (error)
      return {
        error: failure(
          error,
          "No se pudo responder. Puede haber sido resuelto. Actualizá la página.",
        ),
      };
    refresh();
    if (data === "expired") return { success: "Ese pedido ya había vencido." };
    if (data === "void")
      return {
        success:
          "El equipo ya no tiene Responsable: el pedido quedó sin efecto.",
      };
    return {
      success: accept ? "Persona agregada al equipo." : "Pedido rechazado.",
    };
  } catch {
    return { error: "No se pudo responder. Volvé a intentar." };
  }
}
