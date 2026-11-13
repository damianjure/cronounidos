"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { appBaseUrl } from "@/lib/app-path";
import { sendDirectoryInvitation } from "@/lib/directory-invitation";
import { memberLinkUrl, referenceFromForm } from "@/lib/invitations";
import type { FormResult } from "@/lib/ux-forms";

// Every action only forwards to a SECURITY DEFINER function that decides who
// may invite what (private.user_may_invite); nothing here grants anything.
export type LinkResult = FormResult & { url?: string };

const inviteInput = z.object({
  team: z.uuid(),
  person: z.uuid(),
  email: z.email().max(254),
});

export async function inviteTeamMember(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const parsed = inviteInput.safeParse({
    team: form.get("team"),
    person: form.get("person"),
    email: String(form.get("email") ?? "").trim(),
  });
  if (!parsed.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: { email: "Ingresá un correo válido." },
    };
  const a = await requireAccess();
  if (a.state !== "approved") return { message: "Volvé a ingresar." };
  const created = await a.client
    .rpc("invite_person_access", {
      p_org: a.orgId,
      p_person: parsed.data.person,
      p_email: parsed.data.email,
      p_special: null,
      p_levels: [{ team: parsed.data.team, level: "collaborator" }],
    })
    .then(
      (r) => r,
      () => ({ data: null, error: { message: "" } }),
    );
  if (created.error || typeof created.data !== "string") {
    const text = String(created.error?.message ?? "");
    return {
      message: text.includes("in progress")
        ? "Esa persona ya tiene una invitación en curso. Cancelala antes de crear otra."
        : "No podés invitar a esa persona a este equipo.",
    };
  }
  const result = await sendDirectoryInvitation(
    a.client,
    a.orgId,
    created.data,
  ).catch(() => ({
    message:
      "No se pudo confirmar el estado. No crees otra invitación sin revisar la lista.",
  }));
  revalidatePath("/mi-area/equipo");
  return result;
}

export async function retryTeamInvitation(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const id = z.uuid().safeParse(form.get("requestId"));
  if (!id.success) return { message: "Invitación inválida." };
  const a = await requireAccess();
  if (a.state !== "approved") return { message: "Volvé a ingresar." };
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
  const a = await requireAccess();
  if (a.state !== "approved") return { message: "Volvé a ingresar." };
  const created = await a.client
    .rpc("create_member_link", {
      p_org: a.orgId,
      p_team: team.data,
      p_reference: referenceFromForm(form),
    })
    .then(
      (r) => r,
      () => ({ data: null, error: { message: "" } }),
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
  const a = await requireAccess();
  if (a.state !== "approved") return { message: "Volvé a ingresar." };
  const result = await a.client
    .rpc("cancel_member_link", { p_org: a.orgId, p_link: link.data })
    .then(
      (r) => r,
      () => ({ data: false, error: true }),
    );
  if (result.error || result.data !== true)
    return { message: "No se pudo cancelar: el enlace ya cambió de estado." };
  revalidatePath("/mi-area/equipo");
  return { ok: true, message: "Enlace cancelado. Ya no sirve." };
}
