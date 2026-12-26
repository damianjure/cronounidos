"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";

export type CrossTeamState = {
  error?: string;
  /** Possible causes, listed under the error. */
  reasons?: string[];
  success?: string;
};

// E16 T9: a Responsable asks for one of their people to join another team. It
// is a request, not a grant: the destination's Responsable decides and the
// person still has to accept. The organization comes from the session.
export async function requestTeamForPerson(
  _previous: CrossTeamState,
  form: FormData,
): Promise<CrossTeamState> {
  const a = await requireAccess();
  if (a.state !== "approved")
    return { error: "Necesitás una cuenta aprobada para pedir un equipo." };
  const parsed = z
    .object({ person: z.uuid(), team: z.uuid() })
    .safeParse({ person: form.get("person"), team: form.get("team") });
  if (!parsed.success)
    return { error: "Elegí la persona y el equipo. Actualizá la página." };
  const raw = form.get("note");
  const note = typeof raw === "string" && raw.trim() !== "" ? raw.trim() : null;
  try {
    const { error } = await a.client.rpc("request_team_for_person", {
      p_org: a.orgId,
      p_person: parsed.data.person,
      p_team: parsed.data.team,
      p_note: note,
    });
    if (error)
      return {
        error: "No se envió el pedido. Puede ser por esto:",
        reasons: [
          "ya está en ese equipo",
          "ya hay un pedido",
          "no tiene cuenta",
          "la nota pasa los 500 caracteres",
        ],
      };
  } catch {
    return { error: "No se pudo enviar el pedido. Reintentá." };
  }
  revalidatePath("/mi-area/equipo");
  return {
    success:
      "Pedido enviado al Responsable. Si lo aprueba, la persona recibe la invitación.",
  };
}
