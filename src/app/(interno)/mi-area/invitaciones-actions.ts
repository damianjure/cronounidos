"use server";
import { revalidatePath } from "next/cache";
import { isDbError } from "@/lib/db-errors";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import { appBaseUrl } from "@/lib/app-path";
import { sendDirectoryInvitation } from "@/lib/directory-invitation";
import { memberLinkUrl, referenceFromForm } from "@/lib/invitations";
import { QR_READY_NOTE, parseQrLevel, type QrLevel } from "@/lib/qr-invitation";
import type { FormResult } from "@/lib/ux-forms";

// Every action only forwards to a SECURITY DEFINER function that decides who
// may invite what (private.user_may_invite); nothing here grants anything.
// Inviting to a team goes through «Invitar con acceso» (personas/invitaciones-actions).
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
  if (!a) return { message: "Volvé a ingresar." };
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
  if (!a) return { message: "Volvé a ingresar." };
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

export async function cancelTeamLink(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const link = z.uuid().safeParse(form.get("linkId"));
  if (!link.success) return { message: "Enlace inválido." };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Volvé a ingresar." };
  const result = await settle(
    a.client.rpc("cancel_member_link", { p_org: a.orgId, p_link: link.data }),
    { data: false, error: true },
  );
  if (result.error || result.data !== true)
    return { message: "No se pudo cancelar: el enlace ya cambió de estado." };
  revalidatePath("/mi-area/equipo");
  return { ok: true, message: "Enlace cancelado. Ya no sirve." };
}

export type TeamPersonResult = FormResult & {
  personId?: string;
  duplicate?: boolean;
};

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
  const base = appBaseUrl(process.env.APP_URL);
  if (!base)
    return {
      message:
        "Falta configurar la dirección de la aplicación: no se creó el código.",
    };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Volvé a ingresar." };
  const created = await settle(
    a.client.rpc("create_qr_link", {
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
    level,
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

const personInput = z.object({
  team: z.uuid(),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.email().max(254).nullable(),
});

/**
 * A Responsable adds a person to their own team's list. Only forwards to
 * create_team_person, which decides who may (assign on that team, never
 * Programa) and refuses duplicates; the invitation is a separate step.
 */
export async function createTeamPerson(
  _previous: TeamPersonResult,
  form: FormData,
): Promise<TeamPersonResult> {
  void _previous;
  const parsed = personInput.safeParse({
    team: form.get("team"),
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
    email: String(form.get("email") ?? "").trim() || null,
  });
  if (!parsed.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: { firstName: "Escribí el nombre y el apellido." },
    };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Volvé a ingresar." };
  const created = await settle(
    a.client.rpc("create_team_person", {
      p_org: a.orgId,
      p_team: parsed.data.team,
      p_first: parsed.data.firstName,
      p_last: parsed.data.lastName,
      p_email: parsed.data.email,
      p_allow_duplicate: form.get("allowDuplicate") === "on",
    }),
    { data: null, error: { message: "" } },
  );
  if (created.error || typeof created.data !== "string") {
    if (isDbError(created.error, "duplicate"))
      return {
        duplicate: true,
        message:
          "Ya hay alguien con ese nombre o ese correo en la organización (puede estar en otro equipo). Si es otra persona, creala de todos modos.",
      };
    return { message: "No pudimos agregar a la persona a este equipo." };
  }
  revalidatePath("/mi-area/equipo");
  return {
    ok: true,
    personId: created.data,
    message: `${parsed.data.firstName} ${parsed.data.lastName} ya está en la lista del equipo. Podés invitarla ahora.`,
  };
}
