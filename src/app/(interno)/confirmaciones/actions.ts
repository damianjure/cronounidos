"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";
import { confirmationRequest } from "@/lib/confirmations/model";

export async function respondAssignments(form: FormData) {
  let expected: unknown = null;
  const raw = form.get("expected");
  try {
    if (typeof raw === "string" && raw.length <= 32000)
      expected = JSON.parse(raw);
  } catch {
    /* Invalid payload fails closed below. */
  }
  const parsed = confirmationRequest.safeParse({
    meetingId: form.get("meetingId"),
    personId: form.get("personId"),
    status: form.get("status"),
    expected,
    reason:
      typeof form.get("reason") === "string" && form.get("reason") !== ""
        ? form.get("reason")
        : undefined,
  });
  // Answering from «Respuestas» returns there; any other value is dropped.
  const toRespuestas = form.get("volver") === "respuestas";
  const listPath = toRespuestas
    ? "/respuestas?tab=confirmar"
    : "/confirmaciones?";
  const sep = toRespuestas ? "&" : "";
  if (!parsed.success)
    redirect(
      parsed.error.issues.some((i) => i.path[0] === "reason")
        ? `${listPath}${sep}error=motivo`
        : `${listPath}${sep}error=datos`,
    );
  const value = parsed.data;
  // Keep the "Todos" view the person was working in; any other value is dropped.
  // Answering from Inicio returns there; any other value is dropped.
  const fromHome = form.get("volver") === "inicio";
  const url = toRespuestas
    ? `/respuestas?tab=confirmar&meeting=${value.meetingId}`
    : `/confirmaciones?meeting=${value.meetingId}${form.get("ver") === "todos" ? "&ver=todos" : ""}`;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("respond_assignments", {
    p_meeting: value.meetingId,
    p_person: value.personId,
    p_status: value.status,
    p_expected: value.expected,
    p_reason: value.status === "unavailable" ? value.reason : null,
  });
  if (error)
    redirect(
      `${url}&error=${error.message.includes("conflict") ? "conflicto" : "guardar"}`,
    );
  for (const path of [
    "/confirmaciones",
    "/respuestas",
    "/inicio",
    "/cronograma",
    "/calendario",
    "/cobertura",
    `/cronograma/${value.meetingId}/puestos`,
  ])
    revalidatePath(path);
  if (fromHome) redirect("/inicio");
  if (toRespuestas) redirect(`${url}&ok=1`);
  redirect(
    `${url}&ok=1&guardada=${value.personId}#respuesta-${value.personId}`,
  );
}

/** E18 T8: la persona propuesta acepta o rechaza un reemplazo en vivo. */
export async function answerLiveReplacement(form: FormData) {
  const { z } = await import("zod");
  const value = z
    .object({ request: z.uuid(), accept: z.enum(["yes", "no"]) })
    .safeParse(Object.fromEntries(form));
  const back =
    form.get("volver") === "respuestas"
      ? "/respuestas?tab=confirmar&"
      : "/confirmaciones?";
  if (!value.success) redirect(`${back}error=guardar`);
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("respond_live_replacement", {
    p_request: value.data.request,
    p_accept: value.data.accept === "yes",
  });
  revalidatePath("/confirmaciones");
  revalidatePath("/respuestas");
  redirect(error ? `${back}error=conflicto` : `${back}ok=1`);
}
