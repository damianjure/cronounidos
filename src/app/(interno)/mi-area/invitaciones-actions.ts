"use server";
import { revalidatePath } from "next/cache";
import { DB_ERRORS, isDbError } from "@/lib/db-errors";
import { z } from "zod";
import {
  requireApprovedAccess,
  settle,
  type ApprovedAccess,
} from "@/lib/action-guards";
import { appBaseUrl } from "@/lib/app-path";
import { sendDirectoryInvitation } from "@/lib/directory-invitation";
import {
  memberLinkUrl,
  referenceFromForm,
  type InvitationResult,
} from "@/lib/invitations";
import { inviteProgramAccess } from "@/app/(interno)/personas/invitaciones-actions";
import { QR_READY_NOTE, parseQrLevel, type QrLevel } from "@/lib/qr-invitation";
import { findPersonMatches } from "@/lib/person-matches";
import { readAll } from "@/lib/read-all";
import type { FormResult } from "@/lib/ux-forms";

// Every action only forwards to a SECURITY DEFINER function that decides who
// may invite what (private.user_may_invite); nothing here grants anything.
// Inviting to a team goes through inviteProgramAccess (personas/invitaciones-actions).
// The QR (plan 6.3) is the same one-use link with a 10-minute cap and the role
// the database allows the caller to give: see createQrLink below.
export type LinkResult = FormResult & { url?: string };

export async function retryTeamInvitation(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const id = z.uuid().safeParse(form.get("requestId"));
  if (!id.success) return { message: "Invitación inválida." };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const result = await sendDirectoryInvitation(
    a.client,
    a.orgId,
    id.data,
  ).catch(() => ({
    message:
      "No se pudo confirmar el estado. No reenvíes sin revisar la lista.",
  }));
  revalidatePath("/mi-area/equipo");
  return result;
}

export async function createTeamLink(
  _previous: LinkResult,
  form: FormData,
): Promise<LinkResult> {
  void _previous;
  const team = z.uuid().safeParse(form.get("team"));
  if (!team.success) return { message: "Equipo inválido." };
  const base = appBaseUrl(process.env.APP_URL);
  if (!base)
    return {
      message:
        "Falta configurar la dirección de la aplicación: no se creó el enlace.",
    };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const created = await settle(
    a.client.rpc("create_member_link", {
      p_org: a.orgId,
      p_team: team.data,
      p_reference: referenceFromForm(form),
    }),
    { data: null, error: { message: "" } },
  );
  const data = created.data as { token?: unknown } | null;
  if (created.error || typeof data?.token !== "string")
    return { message: "No podés crear un enlace para este equipo." };
  revalidatePath("/mi-area/equipo");
  return {
    ok: true,
    message:
      "Enlace creado. Se muestra una sola vez: copialo ahora. Sirve para una persona y vence en 30 días.",
    url: memberLinkUrl(base, data.token),
  };
}

/** «Enlace para esta persona»: one use, tied to a record without account. */
export async function createPersonLink(
  _previous: LinkResult,
  form: FormData,
): Promise<LinkResult> {
  void _previous;
  const ids = personLinkIds.safeParse({
    team: form.get("team"),
    person: form.get("person"),
  });
  if (!ids.success) return { message: "Revisá el equipo y la persona." };
  const base = appBaseUrl(process.env.APP_URL);
  if (!base)
    return {
      message:
        "Falta configurar la dirección de la aplicación: no se creó el enlace.",
    };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const created = await settle(
    a.client.rpc("create_person_link", {
      p_org: a.orgId,
      p_person: ids.data.person,
      p_team: ids.data.team,
      p_purpose: "link",
    }),
    { data: null, error: { message: "" } },
  );
  const data = created.data as { token?: unknown } | null;
  if (created.error || typeof data?.token !== "string")
    return { message: "No podés crear un enlace para esta persona." };
  revalidatePath("/mi-area/equipo");
  revalidatePath("/personas/[id]", "page");
  return {
    ok: true,
    message:
      "Enlace listo. Copialo ahora: se muestra una sola vez. Es solo para esta persona y vence en 30 días.",
    url: memberLinkUrl(base, data.token),
  };
}

export async function cancelTeamLink(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const link = z.uuid().safeParse(form.get("linkId"));
  if (!link.success) return { message: "Enlace inválido." };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const result = await settle(
    a.client.rpc("cancel_member_link", { p_org: a.orgId, p_link: link.data }),
    { data: false, error: true },
  );
  if (result.error || result.data !== true)
    return { message: "No se pudo cancelar: el enlace ya cambió de estado." };
  revalidatePath("/mi-area/equipo");
  revalidatePath("/personas/[id]", "page");
  return { ok: true, message: "Enlace cancelado. Ya no sirve." };
}

export type QrResult = FormResult & {
  /** El enlace de un uso que la pantalla dibuja como código. */
  url?: string;
  linkId?: string;
  level?: QrLevel;
};

/**
 * Plan 6.3: «Mostrar QR» entrega el mismo enlace de un uso con tope de 10
 * minutos. Las opciones de rol las decide `qr_invite_options`; acá solo se
 * preguntan, para no repetir la regla en el cliente.
 */
export async function loadQrLevels(team: string): Promise<QrLevel[]> {
  const parsed = z.uuid().safeParse(team);
  if (!parsed.success) return [];
  const a = await requireApprovedAccess();
  if (!a) return [];
  const read = await settle(
    a.client.rpc("qr_invite_options", { p_org: a.orgId, p_team: parsed.data }),
    { data: null, error: { message: "" } },
  );
  if (read.error || !Array.isArray(read.data)) return [];
  return read.data.flatMap((value: unknown) => {
    const level = parseQrLevel(value);
    return level ? [level] : [];
  });
}

/**
 * Crea el código de la pantalla abierta. El servidor decide quién puede y con
 * qué rol (`private.may_make_qr`): nunca un rol igual o mayor al propio.
 */
export async function createQrLink(
  _previous: QrResult,
  form: FormData,
): Promise<QrResult> {
  void _previous;
  const team = z.uuid().safeParse(form.get("team"));
  const level = parseQrLevel(form.get("level"));
  if (!team.success || !level) return { message: "Revisá el equipo y el rol." };
  // With a record it is that person's link drawn as a code: always Integrante.
  const person = form.get("person")
    ? z.uuid().safeParse(form.get("person"))
    : null;
  if (person && !person.success) return { message: "Revisá la persona." };
  const base = appBaseUrl(process.env.APP_URL);
  if (!base)
    return {
      message:
        "Falta configurar la dirección de la aplicación: no se creó el código.",
    };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const created = await settle(
    person
      ? a.client.rpc("create_person_link", {
          p_org: a.orgId,
          p_person: person.data,
          p_team: team.data,
          p_purpose: "qr",
        })
      : a.client.rpc("create_qr_link", {
          p_org: a.orgId,
          p_team: team.data,
          p_level: level,
        }),
    { data: null, error: { message: "" } },
  );
  const data = created.data as { id?: unknown; token?: unknown } | null;
  if (
    created.error ||
    typeof data?.token !== "string" ||
    typeof data.id !== "string"
  )
    return { message: "No podés crear un código en este equipo con ese rol." };
  return {
    ok: true,
    message: QR_READY_NOTE,
    url: memberLinkUrl(base, data.token),
    linkId: data.id,
    level: person ? "collaborator" : level,
  };
}

/**
 * Cerrar la pantalla anula el código (decisión 25/11/2026). Es silencioso: lo
 * único que importa es que el código deje de servir, y el tope de 10 minutos
 * cubre el cierre que el navegador no avisa.
 */
export async function closeQrLink(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const link = z.uuid().safeParse(form.get("linkId"));
  if (!link.success) return { message: "" };
  const a = await requireApprovedAccess();
  if (!a) return { message: "" };
  await settle(
    a.client.rpc("close_qr_link", { p_org: a.orgId, p_link: link.data }),
    { data: false, error: { message: "" } },
  );
  return { ok: true, message: "" };
}

const personLinkIds = z.object({ team: z.uuid(), person: z.uuid() });

const personInput = z.object({
  team: z.uuid(),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  /** Only to invite: without it nobody gets an invitation. */
  email: z.string().trim().pipe(z.email().max(254)).nullable(),
  roles: z.array(z.uuid()).max(20),
  allowDuplicate: z.boolean().optional(),
  /** Coordinación stores them through the directory (AddableTeam.create). */
  create: z.enum(["team", "directory"]).optional(),
  /** What an earlier try already stored: the retry does only the rest. */
  saved: z
    .object({
      personId: z.uuid(),
      functions: z.boolean(),
      invited: z.boolean(),
    })
    .optional(),
});
export type NewTeamPerson = z.input<typeof personInput>;
export type NewTeamPersonResult =
  | { ok: true; personId: string; existingAccount: boolean }
  | {
      ok: false;
      message: string;
      duplicate?: boolean;
      saved?: NewTeamPerson["saved"];
    };

/**
 * A new person of the team, with functions and invitation, in one step. Each
 * part only forwards to its own function, and the database decides who may:
 * create_team_person (the Responsable or Admin; it refuses duplicates) or
 * create_directory_person (Coordinación, in the teams where it adds directly),
 * set_person_team_functions and invite_person_access, always as Integrante.
 */
export async function addTeamPerson(
  input: NewTeamPerson,
): Promise<NewTeamPersonResult> {
  const parsed = personInput.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: parsed.error.issues.some((issue) => issue.path[0] === "email")
        ? "Ingresá un correo válido."
        : "Escribí el nombre y el apellido.",
    };
  const { team, firstName, lastName, email, roles, saved } = parsed.data;
  const a = await requireApprovedAccess();
  if (!a) return { ok: false, message: "Tu sesión venció. Ingresá de nuevo." };
  let personId = saved?.personId;
  if (!personId) {
    const created =
      parsed.data.create === "directory"
        ? await createInDirectory(a, parsed.data)
        : await settle(
            a.client.rpc("create_team_person", {
              p_org: a.orgId,
              p_team: team,
              p_first: firstName,
              p_last: lastName,
              p_email: email,
              p_allow_duplicate: parsed.data.allowDuplicate === true,
            }),
            { data: null, error: { message: "" } },
          );
    if (created.error || typeof created.data !== "string")
      return isDbError(created.error, "duplicate")
        ? {
            ok: false,
            duplicate: true,
            message:
              "Ya hay alguien con ese nombre o correo. Puede estar en otro equipo.",
          }
        : {
            ok: false,
            message: "No pudimos agregar a la persona a este equipo.",
          };
    personId = created.data;
  }
  let functions = saved?.functions || !roles.length;
  if (!functions) {
    const stored = await settle(
      a.client.rpc("set_person_team_functions", {
        p_org: a.orgId,
        p_team: team,
        p_person: personId,
        p_expected: [],
        p_roles: roles,
      }),
      { error: true },
    );
    functions = !stored.error;
  }
  let invitation: InvitationResult = { ok: true, message: "" };
  if (email && !saved?.invited) {
    const form = new FormData();
    form.set("person", personId);
    form.set("email", email);
    form.set("access", `collaborator:${team}`);
    invitation = await inviteProgramAccess({ message: "" }, form);
  }
  revalidatePath("/mi-area/equipo");
  revalidatePath("/personas");
  if (functions && invitation.ok)
    return {
      ok: true,
      personId,
      existingAccount: Boolean(invitation.existingAccount),
    };
  return {
    ok: false,
    message: [
      `${firstName} ${lastName} ya está en el equipo.`,
      !functions && "Faltó guardar sus funciones.",
      !invitation.ok && `Faltó la invitación: ${invitation.message}`,
    ]
      .filter(Boolean)
      .join(" "),
    saved: {
      personId,
      functions,
      invited: Boolean(email && invitation.ok) || Boolean(saved?.invited),
    },
  };
}

/** The directory function does not look for duplicates: this does, by name. */
async function createInDirectory(
  a: ApprovedAccess,
  person: z.output<typeof personInput>,
) {
  if (!person.allowDuplicate) {
    const people = await readAll(
      () =>
        a.client
          .from("people")
          .select("id,first_name,last_name")
          .eq("org_id", a.orgId),
      ["id"],
    );
    if (people.error) return { data: null, error: { message: "" } };
    const known = (people.data ?? []).map((p) => ({
      id: p.id as string,
      name: `${p.first_name} ${p.last_name}`,
      email: null,
    }));
    if (findPersonMatches(known, { ...person, email: "" }).length)
      return { data: null, error: { code: DB_ERRORS.duplicate.code } };
  }
  return settle(
    a.client.rpc("create_directory_person", {
      p_org: a.orgId,
      p_request: crypto.randomUUID(),
      p_data: {
        firstName: person.firstName,
        lastName: person.lastName,
        active: true,
        teams: [{ teamId: person.team, roleIds: [] }],
        access: null,
      },
    }),
    { data: null, error: { message: "" } },
  );
}

/** Adds an existing account as Integrante; the database decides who may. */
export async function joinTeamAccount(input: {
  team: string;
  user: string;
}): Promise<boolean> {
  const parsed = z.object({ team: z.uuid(), user: z.uuid() }).safeParse(input);
  if (!parsed.success) return false;
  const a = await requireApprovedAccess();
  if (!a) return false;
  const { error } = await settle(
    a.client.rpc("save_area_member", {
      p_team: parsed.data.team,
      p_user: parsed.data.user,
      p_level: "collaborator",
    }),
    { error: true },
  );
  if (error) return false;
  revalidatePath("/mi-area/equipo");
  revalidatePath("/personas");
  return true;
}
