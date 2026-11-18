"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";
import {
  assignmentNoteRequest,
  confirmationRequest,
} from "@/lib/confirmations/model";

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

// Where the note form was used: Confirmaciones (default), Puestos or the team
// editor. The destination is built here from validated ids, never taken from
// the form as a URL.
function noteDestination(form: FormData, meetingId: string) {
  const team = z.uuid().safeParse(form.get("teamId"));
  switch (form.get("back")) {
    case "puestos":
      return { path: `/cronograma/${meetingId}/puestos`, ok: "ok=1" };
    case "equipo":
      return team.success
        ? {
            path: `/cronograma/${meetingId}/equipos/${team.data}`,
            ok: "ok=nota-asignacion",
          }
        : null;
    default:
      return { path: `/confirmaciones?meeting=${meetingId}`, ok: "ok=nota" };
  }
}
/**
 * The manager's note on an assignment (who can assign for the team writes it;
 * the assigned person only reads it). An empty note clears it.
 */
export async function setAssignmentNote(form: FormData) {
  const parsed = assignmentNoteRequest.safeParse({
    assignmentId: form.get("assignmentId"),
    meetingId: form.get("meetingId"),
    note: typeof form.get("note") === "string" ? form.get("note") : "",
  });
  if (!parsed.success) {
    const id = String(form.get("meetingId") ?? "");
    const back = z.uuid().safeParse(id).success && noteDestination(form, id);
    redirect(
      back
        ? `${back.path}${back.path.includes("?") ? "&" : "?"}error=nota`
        : "/confirmaciones",
    );
  }
  const value = parsed.data;
  const dest = noteDestination(form, value.meetingId);
  if (!dest) redirect("/confirmaciones");
  const join = dest.path.includes("?") ? "&" : "?";
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("set_assignment_note", {
    p_assignment: value.assignmentId,
    p_note: value.note === "" ? null : value.note,
  });
  if (error)
    redirect(
      `${dest.path}${join}error=${error.message.includes("closed") ? "cerrada" : "guardar"}`,
    );
  for (const path of ["/confirmaciones", "/respuestas", "/inicio"])
    revalidatePath(path);
  revalidatePath(dest.path.split("?")[0]);
  redirect(`${dest.path}${join}${dest.ok}`);
}
