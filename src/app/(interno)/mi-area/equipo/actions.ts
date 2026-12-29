"use server";
import { redirect } from "next/navigation";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { isConfirmed } from "@/lib/confirmed";
import { loadMissingTasks, loadTeamReadyMeetings } from "@/lib/team-ready";
import { collectDates, requestForm } from "@/lib/availability/dates";
import {
  MAX_FORMATION_MEMBERS,
  formationMembers,
  equipoReturn,
  formationName,
  loadFormationCandidates,
} from "@/lib/formations";
import { formationErrors } from "@/lib/formation-messages";

/**
 * Plan 6.1 (DECISIONS 25/11/2026): «Formaciones» y «Equipo listo» de «Mi
 * equipo». Consultar a una formación manda la consulta de disponibilidad de
 * siempre: no hay un segundo camino para asignar, y nada asigna directo.
 */
const back = (
  team: unknown,
  tab: "personas" | "formaciones" | "disponibilidad",
  key: "ok" | "error",
  code: string,
) => {
  const id = z.uuid().safeParse(team);
  return `/mi-area/equipo?${id.success ? `area=${id.data}&` : ""}tab=${tab}&${key}=${code}`;
};

/** Un error de la base, traducido al mensaje que la pantalla sabe mostrar. */
function formationError(error: DbErrorLike) {
  if (isDbError(error, "formationExists")) return "formacion-existe";
  if (isDbError(error, "invalidFormation")) return "formacion-invalida";
  if (isDbError(error, "forbidden")) return "permiso";
  return "guardar";
}

function refresh(team: string) {
  revalidatePath("/mi-area/equipo");
  revalidatePath(`/mi-area/equipo?area=${team}`);
  revalidatePath("/mi-area");
}

export async function saveFormation(form: FormData) {
  const team = z.uuid().safeParse(form.get("team"));
  if (!team.success)
    return redirect(back(null, "formaciones", "error", "guardar"));
  const rawFormation = form.get("formation");
  const formation = rawFormation ? z.uuid().safeParse(rawFormation) : null;
  if (formation && !formation.success)
    return redirect(back(team.data, "formaciones", "error", "guardar"));
  const name = formationName.safeParse(form.get("name"));
  // Answered to the form (see KeepForm), so what was loaded stays.
  const refused = (code: string) => ({ message: formationErrors[code] });
  if (!name.success) return refused("formacion-nombre");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  // Las personas y sus funciones se leen acá, del equipo: el formulario no
  // decide quiénes son ni qué función tienen.
  const candidates = await loadFormationCandidates(access, team.data);
  const members = formationMembers(candidates, (field) => form.get(field));
  if (members.length === 0) return refused("formacion-vacia");
  if (members.length > MAX_FORMATION_MEMBERS)
    return refused("formacion-grande");
  const { error } = await access.client.rpc("save_team_formation", {
    p_team: team.data,
    p_formation: formation?.success ? formation.data : null,
    p_name: name.data,
    p_members: members,
  });
  if (error) return refused(formationError(error));
  refresh(team.data);
  return redirect(back(team.data, "formaciones", "ok", "formacion"));
}

export async function deleteFormation(form: FormData) {
  const team = z.uuid().safeParse(form.get("team"));
  const formation = z.uuid().safeParse(form.get("formation"));
  if (!team.success || !formation.success || !isConfirmed(form))
    return redirect(
      back(team.success ? team.data : null, "formaciones", "error", "guardar"),
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("delete_team_formation", {
    p_formation: formation.data,
  });
  if (error)
    return redirect(
      back(team.data, "formaciones", "error", formationError(error)),
    );
  refresh(team.data);
  return redirect(back(team.data, "formaciones", "ok", "formacion-quitada"));
}

/**
 * Tanda 6: take out of the team someone who has no account. The database
 * decides who may, frees their future assignments and keeps their history.
 */
export async function removeUnlinkedMember(form: FormData) {
  const team = z.uuid().safeParse(form.get("team"));
  const person = z.uuid().safeParse(form.get("person"));
  if (!team.success || !person.success || !isConfirmed(form))
    return redirect(
      back(team.success ? team.data : null, "personas", "error", "confirmar"),
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const base = `/mi-area/equipo?area=${team.data}`;
  const { error } = await access.client.rpc("remove_team_member", {
    p_org: access.orgId,
    p_team: team.data,
    p_person: person.data,
  });
  if (error) return redirect(`${base}&error=equipo`);
  refresh(team.data);
  return redirect(`${base}&ok=quitada`);
}

/** «Consultar a esta formación»: la consulta de disponibilidad, con su función. */
export async function consultFormation(form: FormData) {
  const teamId = String(form.get("teamId") ?? "");
  // From «Equipo» it returns there, with the same meeting; otherwise as always.
  const answer = (key: "ok" | "error", code: string) =>
    equipoReturn(form, teamId, key, code) ??
    back(teamId, "disponibilidad", key, code);
  const parsed = requestForm.safeParse({ teamId, dates: collectDates(form) });
  const formation = z.uuid().safeParse(form.get("formation"));
  if (!parsed.success || !formation.success)
    return redirect(answer("error", "formacion"));
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc(
    "request_availability_from_formation",
    {
      p_team: parsed.data.teamId,
      p_formation: formation.data,
      p_dates: parsed.data.dates,
    },
  );
  if (error) {
    return redirect(
      answer(
        "error",
        isDbError(error, "invalidDates")
          ? "fechas"
          : isDbError(error, "emptyFormation")
            ? "vacia"
            : isDbError(error, "nobodyToAsk")
              ? "nadie"
              : isDbError(error, "forbidden")
                ? "permiso"
                : "guardar",
      ),
    );
  }
  revalidatePath("/mi-area/equipo");
  revalidatePath("/mi-area");
  revalidatePath("/disponibilidad");
  return redirect(answer("ok", "consultada"));
}

/** «Equipo listo»: el Responsable marca su equipo; el aviso va al Coordinador. */
export async function markTeamReady(form: FormData) {
  const team = z.uuid().safeParse(form.get("team"));
  const meeting = z.uuid().safeParse(form.get("meeting"));
  if (!team.success || !meeting.success)
    return redirect(
      back(team.success ? team.data : null, "personas", "error", "guardar"),
    );
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  // Marked from «Equipo»: go back there, with the same meeting.
  const answer = (key: "ok" | "error", code: string) =>
    form.get("back") === "equipo"
      ? `/mi-area?area=${team.data}&meeting=${meeting.data}&${key}=${code}`
      : back(team.data, "personas", key, code);
  const refused = (error: Parameters<typeof isDbError>[0]) =>
    redirect(
      answer(
        "error",
        isDbError(error, "meetingClosed")
          ? "cerrada"
          : isDbError(error, "pendingTasks")
            ? "tareas"
            : isDbError(error, "forbidden")
              ? "permiso"
              : "guardar",
      ),
    );
  // Necesaria tasks always block, also after the warning about positions.
  const tasks = await loadMissingTasks(access, meeting.data, team.data);
  if (tasks.missing === undefined) return refused(tasks.error);
  if (tasks.missing > 0) return redirect(answer("error", "tareas"));
  // An incomplete team may still be marked, but only after the warning: the
  // missing count comes from the base, never from the client.
  if (!isConfirmed(form)) {
    const meetings = await loadTeamReadyMeetings(access, team.data);
    const row = meetings?.find((m) => m.meetingId === meeting.data);
    if (row && row.required > row.confirmed)
      return redirect(answer("error", "faltan"));
  }
  const { error } = await access.client.rpc("mark_team_ready", {
    p_meeting: meeting.data,
    p_team: team.data,
  });
  if (error) return refused(error);
  refresh(team.data);
  revalidatePath(`/cronograma/${meeting.data}/personas`);
  revalidatePath(`/cronograma/${meeting.data}/personas`);
  revalidatePath("/mi-area");
  return redirect(answer("ok", "listo"));
}
