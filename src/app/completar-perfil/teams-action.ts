"use server";
import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { noteFromForm, teamIdsFromForm } from "@/lib/team-request";

// What the person picks is a REQUEST: it grants nothing until an administrator,
// or the responsable of that team, accepts it. The organization comes from the
// database (the caller's own live invitation), never from the form.
export async function requestTeams(form: FormData): Promise<void> {
  const access = await accessContext();
  if (access.state === "anonymous" || access.state === "unconfigured")
    redirect("/ingresar");
  const client = await serverClient();
  const { data: info } = await client.rpc("my_team_invitation");
  const orgId =
    info && typeof (info as { orgId?: unknown }).orgId === "string"
      ? (info as { orgId: string }).orgId
      : null;
  if (!orgId) redirect("/completar-perfil");
  const teamIds = teamIdsFromForm(form);
  const { data: count, error } = await client.rpc("submit_my_team_requests", {
    p_org: orgId,
    p_teams: teamIds,
    p_note: noteFromForm(form),
  });
  const result = error
    ? "error"
    : teamIds.length === 0
      ? "retiradas"
      : typeof count === "number" && count > 0
        ? "enviado"
        : "sin-cambios";
  redirect(`/completar-perfil?equipos=${result}`);
}
