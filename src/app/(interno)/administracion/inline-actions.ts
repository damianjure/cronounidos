"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import type { FormResult } from "@/lib/ux-forms";
import { sendDirectoryInvitation } from "@/lib/directory-invitation";
export async function sendDirectoryRequest(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const requestId = z.uuid().safeParse(form.get("requestId"));
  if (!requestId.success) return { message: "Solicitud inválida." };
  const a = await requireAccess();
  if (a.state !== "approved") return { message: "Volvé a ingresar." };
  const email = form.get("email");
  if (email) {
    const parsed = z.email().max(254).safeParse(email);
    if (!parsed.success)
      return {
        message: "Revisá el correo de invitación.",
        fieldErrors: { email: "Ingresá un correo válido." },
      };
    const update = await a.client
      .from("directory_access_requests")
      .update({ email: parsed.data })
      .eq("id", requestId.data)
      .eq("org_id", a.orgId)
      .eq("status", "draft")
      .select("id")
      .maybeSingle();
    if (update.error || !update.data)
      return {
        message: "No se pudo actualizar el destinatario. Conservamos el dato.",
      };
  }
  const result = await sendDirectoryInvitation(
    a.client,
    a.orgId,
    requestId.data,
  ).catch(() => ({
    message:
      "No se pudo confirmar el estado. No crees otra persona ni reenvíes sin revisar la solicitud.",
  }));
  revalidatePath("/administracion");
  revalidatePath("/personas");
  return result;
}
export async function approveDirectoryRequest(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const id = z.uuid().safeParse(form.get("requestId"));
  if (!id.success) return { message: "Solicitud inválida." };
  const a = await requireAccess();
  if (a.state !== "approved") return { message: "Volvé a ingresar." };
  const result = await a.client
    .rpc("approve_directory_access", { p_org: a.orgId, p_request: id.data })
    .then(
      (result) => result,
      () => ({ error: true }),
    );
  if (result.error) {
    const text = String((result.error as { message?: unknown }).message ?? "");
    if (text.includes("Legacy request"))
      return { message: "Solicitud antigua: elegí el acceso nuevo." };
    if (text.includes("Access already defined"))
      return {
        message:
          "La cuenta ya tiene accesos definidos. Cambialos desde Accesos; la solicitud no se aplicó.",
      };
  }
  if (result.error)
    return {
      message:
        "No se aprobó el acceso. Revisá si la identidad ya está vinculada a otra persona y sus permisos actuales.",
    };
  revalidatePath("/administracion");
  revalidatePath("/personas");
  return {
    ok: true,
    message:
      "Acceso aprobado y persona vinculada explícitamente. Los permisos previos se conservaron.",
  };
}

async function invitationAction(
  form: FormData,
  rpcName: "cancel_directory_invitation" | "renew_directory_invitation",
  done: string,
): Promise<FormResult> {
  const id = z.uuid().safeParse(form.get("requestId"));
  if (!id.success) return { message: "Solicitud inválida." };
  const a = await requireAccess();
  if (a.state !== "approved") return { message: "Volvé a ingresar." };
  const result = await a.client
    .rpc(rpcName, { p_org: a.orgId, p_request: id.data })
    .then(
      (r) => r,
      () => ({ data: false, error: true }),
    );
  if (result.error || result.data !== true)
    return {
      message: "No se pudo completar. La invitación ya cambió de estado.",
    };
  revalidatePath("/administracion");
  return { ok: true, message: done };
}
export async function cancelDirectoryInvitation(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  return invitationAction(
    form,
    "cancel_directory_invitation",
    "Invitación cancelada. Ya no habilita a nadie.",
  );
}
export async function renewDirectoryInvitation(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  return invitationAction(
    form,
    "renew_directory_invitation",
    "Invitación renovada por 30 días más.",
  );
}
