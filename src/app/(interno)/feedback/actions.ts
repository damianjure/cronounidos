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
  if (!parsed.success)
    redirect("/bandeja?tab=responder&error=feedback-datos#feedback");
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const mentions = mentionsFromForm(form);
  const { error } = await access.client.rpc("submit_meeting_feedback", {
    p_request: parsed.data.requestId,
    p_category: parsed.data.category,
    p_comment: parsed.data.comment,
    ...(mentions.length ? { p_mentions: mentions } : {}),
  });
  if (error) redirect("/bandeja?tab=responder&error=feedback-guardar#feedback");
  for (const path of ["/bandeja", "/feedback/admin", "/inicio"])
    revalidatePath(path);
  redirect("/bandeja?tab=responder&ok=feedback#feedback");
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
        "Elegí una categoría y revisá el comentario. Tu borrador sigue acá.",
    };
  const access = await requireAccess();
  if (access.state !== "approved")
    return {
      message:
        "La sesión no está disponible. Tu borrador sigue en esta página.",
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
        "No se pudo confirmar el envío. Tu borrador sigue acá. Revisá la conexión y reintentá.",
    };
  for (const path of ["/bandeja", "/feedback/admin", "/inicio"])
    revalidatePath(path);
  // The answered request leaves the list and takes this form with it, so the
  // result is said at the top of Bandeja.
  redirect(
    `/bandeja?tab=responder&ok=${mentions.length ? "feedback-avisado" : "feedback"}`,
  );
}
