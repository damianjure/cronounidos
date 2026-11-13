"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";
import { feedbackSubmission, mentionsFromForm } from "@/lib/feedback/model";
export async function submitFeedback(form: FormData) {
  const parsed = feedbackSubmission.safeParse({
    requestId: form.get("requestId"),
    category: form.get("category"),
    comment: form.get("comment"),
  });
  if (!parsed.success) redirect("/feedback?error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const mentions = mentionsFromForm(form);
  const { error } = await access.client.rpc("submit_meeting_feedback", {
    p_request: parsed.data.requestId,
    p_category: parsed.data.category,
    p_comment: parsed.data.comment,
    ...(mentions.length ? { p_mentions: mentions } : {}),
  });
  if (error) redirect("/feedback?error=guardar");
  for (const path of ["/feedback", "/feedback/admin", "/inicio"])
    revalidatePath(path);
  redirect("/feedback?ok=1");
}

export async function submitFeedbackInline(
  _previous: import("@/lib/ux-forms").FormResult,
  form: FormData,
): Promise<import("@/lib/ux-forms").FormResult> {
  const parsed = feedbackSubmission.safeParse({
    requestId: form.get("requestId"),
    category: form.get("category"),
    comment: form.get("comment"),
  });
  if (!parsed.success)
    return {
      message:
        "Elegí una categoría y revisá el comentario. Conservamos el borrador.",
    };
  const access = await requireAccess();
  if (access.state !== "approved")
    return {
      message:
        "La sesión no está disponible. Conservamos el borrador en esta página.",
    };
  const mentions = mentionsFromForm(form);
  const result = await access.client
    .rpc("submit_meeting_feedback", {
      p_request: parsed.data.requestId,
      p_category: parsed.data.category,
      p_comment: parsed.data.comment,
      ...(mentions.length ? { p_mentions: mentions } : {}),
    })
    .then(
      (result) => result,
      () => ({ error: true }),
    );
  if (result.error)
    return {
      message:
        "No se pudo confirmar el envío. Conservamos el borrador; revisá conexión y estado de la solicitud antes de reintentar.",
    };
  for (const path of ["/feedback", "/feedback/admin", "/inicio"])
    revalidatePath(path);
  return { ok: true, message: "Respuesta enviada." };
}
