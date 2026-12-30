"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAccess } from "@/lib/auth";
export type TeamRequestActionState = { error?: string; success?: string };
export async function resolveTeamRequest(
  _previous: TeamRequestActionState,
  form: FormData,
): Promise<TeamRequestActionState> {
  const a = await requireAccess();
  if (a.state !== "approved")
    return {
      error: "Necesitás una cuenta aprobada para resolver solicitudes.",
    };
  const parsed = z
    .object({ request: z.uuid(), decision: z.enum(["approve", "reject"]) })
    .safeParse({
      request: form.get("request"),
      decision: form.get("decision"),
    });
  if (!parsed.success)
    return { error: "La solicitud no es válida. Actualizá la página." };
  // The RPC rechecks the actor's authority and locks the pending request.
  try {
    const { error } = await a.client.rpc("resolve_team_request", {
      p_request: parsed.data.request,
      p_approve: parsed.data.decision === "approve",
    });
    if (error)
      return {
        error:
          "No se pudo responder. Puede que ya esté resuelta. Actualizá la página.",
      };
  } catch {
    return { error: "No se pudo responder. Reintentá." };
  }
  revalidatePath("/personas");
  revalidatePath("/mi-area/equipo");
  revalidatePath("/bandeja");
  // The card leaves the Bandeja once answered, so the list says it was done.
  if (form.get("volver") === "bandeja")
    redirect(
      `/bandeja?tab=responder&ok=${parsed.data.decision === "approve" ? "sumar" : "no-sumar"}`,
    );
  // Stay in the current inbox: no caller-controlled return URL.
  return {
    success:
      parsed.data.decision === "approve"
        ? "Solicitud aprobada."
        : "Solicitud rechazada.",
  };
}
