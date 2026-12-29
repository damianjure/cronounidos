"use server";

import { isConfirmed } from "@/lib/confirmed";
import { isDbError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";
import { requireAccess } from "@/lib/auth";
import { requireApprovedAccess } from "@/lib/action-guards";
import {
  parseDirectoryInput,
  teamMemberInput,
  teamMembersInput,
} from "@/lib/directory-input";
import { normalizeDirectorySearch } from "@/lib/directory-presentation";
import { permissionRpc } from "@/lib/permission-rpc";

type Kind = "people" | "teams" | "roles";
const kindSchema = z.enum(["people", "teams", "roles"]);

// SQLSTATE 42501 raised by the guard_base_team trigger; plain RLS refusals share
// the code, so the message is checked too.
function isLockedTeam(error: { code?: string; message?: string } | null) {
  return (
    error?.code === "42501" && /Base team is locked/.test(error.message ?? "")
  );
}
function isDuplicate(error: { code?: string } | null) {
  return error?.code === "23505";
}
const DUPLICATE_MESSAGES: Partial<Record<Kind, string>> = {
  teams: "Ya existe un equipo con ese nombre.",
  roles: "Ya existe una función con ese nombre en este equipo.",
};
const LOCKED_TEAM_MESSAGE =
  "Este es un equipo base: no se puede renombrar, archivar ni eliminar.";

function fail(code: string): never {
  redirect(`/personas?error=${code}`);
}
/** Stays where the roles are: the team's «Funciones», or Equipos for a general one. */
function roleInUse(teamId: string | null): never {
  redirect(
    `/personas?error=rol-uso&view=equipos${teamId ? `&team=${teamId}&section=roles` : ""}`,
  );
}
function done(
  view: "personas" | "equipos" = "personas",
  teamId: string | null = null,
  section?: "roles",
  ok = "1",
): never {
  revalidatePath("/personas");
  revalidatePath("/cronograma");
  redirect(
    `/personas?ok=${ok}${view === "equipos" ? `&view=equipos${teamId ? `&team=${teamId}` : ""}${section === "roles" ? "&section=roles" : ""}` : "&view=personas"}`,
  );
}

/**
 * Who may edit a team's list is decided by `can_edit_team_list` in the
 * database (organization «asignar», the team's Responsable, or an Integrante
 * with «Manejar integrantes»). Ask the same question instead of copying it, so
 * nobody fails late and nobody is turned away early.
 */
async function listContext(teamId: string) {
  const a = await requireAccess();
  if (a.state !== "approved") fail("acceso");
  const { data, error } = await a.client.rpc("can_edit_team_list", {
    p_org: a.orgId,
    p_team: teamId,
  });
  if (error || !data) fail("acceso");
  return a;
}

async function context(
  permission: "assign" | "edit_roles" | "administer",
  teamId: string | null = null,
) {
  const a = await requireAccess();
  if (a.state !== "approved") fail("acceso");
  const { data, error } = await permissionRpc(a.client, "has_permission", {
    p_org: a.orgId,
    p_permission: permission,
    p_team: teamId,
  });
  if (error || !data) fail("acceso");
  return a;
}

export async function saveDirectoryItem(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const kind = kindSchema.safeParse(form.get("kind"));
  const rawId = form.get("id") || null;
  const id = rawId ? z.uuid().safeParse(rawId) : null;
  if (!kind.success || (id && !id.success))
    return { message: "Datos inválidos. Volvé a abrir el formulario." };
  let values;
  try {
    values = parseDirectoryInput(kind.data, form);
  } catch (error) {
    return {
      message: "Revisá los campos indicados.",
      fieldErrors:
        error instanceof z.ZodError
          ? fieldErrors(error.issues, {
              first_name: {
                name: "firstName",
                message: "Ingresá un nombre de hasta 100 caracteres.",
              },
              last_name: {
                name: "lastName",
                message: "Ingresá un apellido de hasta 100 caracteres.",
              },
              name: {
                name: "name",
                message: "Ingresá un nombre de hasta 100 caracteres.",
              },
              team_id: {
                name: "teamId",
                message: "Volvé a abrir el equipo y reintentá.",
              },
            })
          : undefined,
    };
  }
  const teamId =
    "team_id" in values && typeof values.team_id === "string"
      ? values.team_id
      : null;
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión no permite guardar. Volvé a ingresar." };
  const permission = await permissionRpc(a.client, "has_permission", {
    p_org: a.orgId,
    p_permission: kind.data === "people" ? "assign" : "edit_roles",
    p_team: teamId,
  });
  if (permission.error)
    return {
      message:
        "No se pudieron verificar tus permisos. Tus datos siguen acá. Reintentá.",
    };
  if (!permission.data)
    return {
      message: "No tenés permiso para guardar este cambio. Hablá con Admin.",
    };
  const target: Kind = kind.data;
  if (
    id?.success &&
    target === "people" &&
    "active" in values &&
    !values.active
  ) {
    // Only Administración deactivates a person (the database enforces it too).
    // Everyone else saves the rest of the form and the person stays as it was.
    const admin = await permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "administer",
      p_team: null,
    });
    if (admin.error)
      return {
        message:
          "No se pudieron verificar tus permisos. Tus datos siguen acá. Reintentá.",
      };
    if (!admin.data) delete (values as { active?: boolean }).active;
  }
  if (target === "roles" && teamId && "name" in values) {
    // The database only refuses the very same spelling.
    const roles = await a.client
      .from("roles")
      .select("id,name")
      .eq("org_id", a.orgId)
      .eq("team_id", teamId);
    if (roles.error)
      return {
        message:
          "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
      };
    const wanted = normalizeDirectorySearch(values.name);
    const same = (roles.data ?? []).filter(
      (role) => normalizeDirectorySearch(role.name) === wanted,
    );
    // A role that keeps its name can still be edited, repeated or not.
    if (same.length && !same.some((role) => role.id === id?.data))
      return { message: DUPLICATE_MESSAGES.roles ?? "" };
  }
  if (id?.success) {
    const { data, error } = await a.client
      .from(target)
      .update(values)
      .eq("org_id", a.orgId)
      .eq("id", id.data)
      .select("id")
      .maybeSingle();
    if (isLockedTeam(error)) return { message: LOCKED_TEAM_MESSAGE };
    if (isDuplicate(error) && DUPLICATE_MESSAGES[target])
      return { message: DUPLICATE_MESSAGES[target] };
    if (error || !data)
      return {
        message:
          "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
      };
  } else {
    const { error } = await a.client
      .from(target)
      .insert({ ...values, org_id: a.orgId });
    if (isDuplicate(error) && DUPLICATE_MESSAGES[target])
      return { message: DUPLICATE_MESSAGES[target] };
    if (error)
      return {
        message:
          "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
      };
  }
  revalidatePath("/personas");
  revalidatePath("/cronograma");
  return { ok: true, message: "Directorio actualizado." };
}

export async function deleteDirectoryItem(form: FormData) {
  const kind = kindSchema.safeParse(form.get("kind"));
  const id = z.uuid().safeParse(form.get("id"));
  const teamId = form.get("teamId") || null;
  if (
    !kind.success ||
    !id.success ||
    (teamId && !z.uuid().safeParse(teamId).success)
  )
    fail("datos");
  // Only Administración deletes a person (the database enforces it too).
  const a = await context(
    kind.data === "people" ? "administer" : "edit_roles",
    kind.data === "roles" ? String(teamId || "") || null : null,
  );
  const { data, error } = await a.client
    .from(kind.data)
    .delete()
    .eq("org_id", a.orgId)
    .eq("id", id.data)
    .select("id")
    .maybeSingle();
  if (isLockedTeam(error)) fail("bloqueado");
  // 23503: posts or assignments still name the role.
  if (kind.data === "roles" && error?.code === "23503")
    roleInUse(String(teamId || "") || null);
  if (error || !data) fail("uso");
  done(
    kind.data === "people" ? "personas" : "equipos",
    kind.data === "roles" ? String(teamId || "") || null : null,
    kind.data === "roles" && teamId ? "roles" : undefined,
  );
}

export async function addTeamMember(form: FormData) {
  const values = teamMemberInput.safeParse({
    team_id: form.get("teamId"),
    person_id: form.get("personId"),
  });
  if (!values.success) fail("datos");
  const a = await listContext(values.data.team_id);
  // Same rule as addTeamMembers (ADM-12): an inactive person is not added.
  const person = await a.client
    .from("people")
    .select("id")
    .eq("org_id", a.orgId)
    .eq("id", values.data.person_id)
    .eq("active", true)
    .maybeSingle();
  if (person.error || !person.data) fail("datos");
  const { error } = await a.client.rpc("add_team_members", {
    p_org: a.orgId,
    p_team: values.data.team_id,
    p_people: [values.data.person_id],
  });
  if (error) fail("guardar");
  done("equipos", values.data.team_id);
}

export async function addTeamMembers(form: FormData) {
  const parsed = teamMembersInput.safeParse({
    teamId: form.get("teamId"),
    personIds: form.getAll("personIds"),
  });
  if (!parsed.success) fail("datos");
  const { teamId, personIds } = parsed.data;
  const a = await listContext(teamId);
  const people = await a.client
    .from("people")
    .select("id")
    .eq("org_id", a.orgId)
    .eq("active", true)
    .in("id", personIds);
  if (people.error || people.data?.length !== personIds.length) fail("datos");
  // The database adds them in one statement (a duplicate or stale selection
  // rejects the whole selection) and gives access to those with an account.
  const result = await a.client.rpc("add_team_members", {
    p_org: a.orgId,
    p_team: teamId,
    p_people: personIds,
  });
  if (result.error) fail("guardar");
  done("equipos", teamId);
}

/**
 * E17 T5 · retirar a un Integrante: la función de la base quita sus
 * asignaciones futuras de ese equipo, avisa y deja el registro.
 */
/**
 * «Hacer responsable» / «Quitar como responsable» from the member's sheet. It is
 * only a PROPOSAL the person accepts; the database decides who may name (Admin,
 * or Programa on a team it runs) and refuses a person with no active account.
 */
export async function setTeamResponsibleForPerson(form: FormData) {
  const teamId = z.uuid().safeParse(form.get("teamId"));
  const personId = z.uuid().safeParse(form.get("personId"));
  const enabled = form.get("enabled") === "on";
  if (!teamId.success || !personId.success) fail("datos");
  if (!enabled && !isConfirmed(form)) fail("confirmar");
  const a = await requireAccess();
  if (a.state !== "approved") fail("acceso");
  const { error } = await a.client.rpc("set_team_responsible_for_person", {
    p_team: teamId.data,
    p_person: personId.data,
    p_enabled: enabled,
  });
  if (error) fail("guardar");
  done("equipos", teamId.data, undefined, enabled ? "propuesta" : "1");
}

export async function removeTeamMember(form: FormData) {
  const id = z.uuid().safeParse(form.get("id"));
  const teamId = z.uuid().safeParse(form.get("teamId"));
  if (!id.success || !teamId.success) fail("datos");
  if (!isConfirmed(form)) fail("confirmar");
  const a = await listContext(teamId.data);
  const { data: row } = await a.client
    .from("team_memberships")
    .select("person_id")
    .eq("org_id", a.orgId)
    .eq("team_id", teamId.data)
    .eq("id", id.data)
    .maybeSingle();
  if (!row) fail("guardar");
  const { error } = await a.client.rpc("remove_team_member", {
    p_org: a.orgId,
    p_team: teamId.data,
    p_person: row.person_id as string,
  });
  if (error) fail(isDbError(error, "responsible") ? "responsable" : "guardar");
  done("equipos", teamId.data);
}

/** Contact writes intentionally do not create or update Auth identities. */
export async function savePersonContact(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const { contactInput } = await import("@/lib/contact-input");
  const parsed = contactInput.safeParse({
    personId: form.get("personId"),
    email: form.get("email"),
    phone: form.get("phone"),
  });
  if (!parsed.success)
    return {
      message: "Revisá los datos de contacto.",
      fieldErrors: fieldErrors(parsed.error.issues, {
        email: {
          name: "email",
          message: "Ingresá un correo válido de hasta 254 caracteres.",
        },
        phone: {
          name: "phone",
          message:
            "Usá entre 7 y 15 dígitos, con código de país si lo conocés.",
        },
      }),
    };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Volvé a ingresar para guardar." };
  const permission = await permissionRpc(a.client, "has_permission", {
    p_org: a.orgId,
    p_permission: "manage_contacts",
    p_team: null,
  });
  // has_permission also honors the global administer grant.
  if (permission.error || !permission.data)
    return {
      message:
        "No se pudo autorizar el cambio de contacto. Tus datos siguen acá.",
    };
  const { data, error } = await a.client
    .from("person_contacts")
    .upsert(
      {
        org_id: a.orgId,
        person_id: parsed.data.personId,
        email: parsed.data.email,
        phone: parsed.data.phone,
      },
      { onConflict: "org_id,person_id" },
    )
    .select("person_id")
    .maybeSingle();
  if (error || !data)
    return {
      message: "No se guardó el contacto. Tus datos siguen acá. Reintentá.",
    };
  revalidatePath("/personas");
  return {
    ok: true,
    message: "Contacto actualizado. No se enviaron invitaciones.",
  };
}
