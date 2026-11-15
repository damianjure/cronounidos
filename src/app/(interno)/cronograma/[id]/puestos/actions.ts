"use server";
import { reasonLengthOk } from "@/lib/reason-length";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";
import {
  configureRequest,
  staffRequest,
  staffingMessages,
} from "@/lib/staffing/model";
import type { FormResult } from "@/lib/ux-forms";
export async function configurePosition(form: FormData) {
  const value = configureRequest.safeParse(Object.fromEntries(form));
  if (!value.success) return invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("configure_meeting_position", {
    p_meeting: p.meetingId,
    p_version: p.version,
    p_team: p.teamId,
    p_role: p.roleId,
    p_priority: p.priority,
    p_quantity: p.quantity,
  });
  finish(p.meetingId, error?.message);
}
export async function staffPosition(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const value = staffRequest.safeParse({
    ...Object.fromEntries(form),
    expected: form.get("expected") || null,
    status: form.get("status") || null,
    respondedAt: form.get("respondedAt") || null,
  });
  if (!value.success) return inForm("datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const reason = await justifyIfRequested(
    access,
    p.meetingId,
    p.personId,
    form,
  );
  if (reason) return finishInForm(p.meetingId, reason);
  const { error } = await access.client.rpc("staff_meeting_position", {
    p_position: p.positionId,
    p_version: p.version,
    p_person: p.personId,
    p_expected: p.expected,
    p_status: p.status,
    p_responded_at: p.respondedAt,
  });
  return finishInForm(p.meetingId, error?.message);
}
// A reason typed in the form is recorded before assigning someone who marked
// the meeting day as unavailable; without it the database refuses.
async function justifyIfRequested(
  access: Extract<
    Awaited<ReturnType<typeof requireAccess>>,
    { state: "approved" }
  >,
  meetingId: string,
  personId: string,
  form: FormData,
) {
  const reason = String(form.get("unavailableReason") ?? "").trim();
  if (!reason) return null;
  if (!reasonLengthOk(reason)) return "Invalid reason";
  const { error } = await access.client.rpc("justify_unavailable_assignment", {
    p_meeting: meetingId,
    p_person: personId,
    p_reason: reason,
  });
  return error?.message ?? null;
}
function errorCode(error: string) {
  if (error.includes("Person unavailable")) return "disponibilidad";
  if (error.includes("Invalid reason")) return "motivo";
  if (error.includes("Replacement changed")) return "reemplazo";
  if (error.includes("Not live")) return "envivo";
  return error.toLowerCase().includes("conflict") ? "conflicto" : "guardar";
}
// Invalid input goes back to the page with a code the page explains: a thrown
// message never reaches the browser in production.
function invalid(form: FormData, code: string) {
  const id = String(form.get("meetingId") ?? "");
  redirect(
    /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)
      ? `/cronograma/${id}/puestos?error=${code}`
      : "/cronograma",
  );
}
function revalidateStaffing(id: string) {
  for (const path of [
    "/calendario",
    "/cobertura",
    "/confirmaciones",
    "/cronograma",
    `/cronograma/${id}/puestos`,
  ])
    revalidatePath(path);
}
// The forms with free text keep the person on the form with the message, so
// the reason they typed is not lost (acta L1566). Only success leaves.
const inForm = (code: string): FormResult => ({
  message: staffingMessages[code] ?? staffingMessages.guardar,
});
function finishInForm(id: string, error?: string): FormResult {
  if (error) return inForm(errorCode(error));
  revalidateStaffing(id);
  return redirect(`/cronograma/${id}/puestos?ok=1`);
}
function finish(id: string, error?: string) {
  revalidateStaffing(id);
  redirect(
    `/cronograma/${id}/puestos${error ? `?error=${errorCode(error)}` : "?ok=1"}`,
  );
}

export async function justifyConflict(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const { exceptionRequest } = await import("@/lib/staffing/model");
  const value = exceptionRequest.safeParse(Object.fromEntries(form));
  if (!value.success) return inForm("justificacion");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("justify_staffing_conflict", {
    p_meeting: p.meetingId,
    p_fingerprint: p.fingerprint,
    p_reason: p.reason,
  });
  return finishInForm(p.meetingId, error?.message);
}

export async function adjustPosition(form: FormData) {
  const { z } = await import("zod");
  const value = z
    .object({
      meetingId: z.uuid(),
      positionId: z.uuid(),
      version: z.coerce.number().int().positive(),
      priority: z.enum(["critical", "required", "optional"]),
      operation: z.enum(["priority", "remove"]),
      ack: z.literal("yes"),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return invalid(form, "confirmar");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("adjust_meeting_position", {
    p_position: p.positionId,
    p_version: p.version,
    p_priority: p.priority,
    p_remove: p.operation === "remove",
  });
  finish(p.meetingId, error?.message);
}

export async function replaceBlockPerson(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const { z } = await import("zod");
  const value = z
    .object({
      meetingId: z.uuid(),
      assignmentId: z.uuid(),
      personId: z.uuid(),
      version: z.coerce.number().int().positive(),
      ack: z.literal("yes"),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return inForm("confirmar");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const reason = await justifyIfRequested(
    access,
    p.meetingId,
    p.personId,
    form,
  );
  if (reason) return finishInForm(p.meetingId, reason);
  const { error } = await access.client.rpc("replace_block_person", {
    p_meeting: p.meetingId,
    p_version: p.version,
    p_assignment: p.assignmentId,
    p_person: p.personId,
  });
  return finishInForm(p.meetingId, error?.message);
}

/** Responsable de participación del equipo en esta reunión (E17 T11). Vacío lo deja sin elegir. */
export async function setParticipationLead(form: FormData) {
  const { z } = await import("zod");
  const value = z
    .object({
      meetingId: z.uuid(),
      teamId: z.uuid(),
      personId: z.union([z.uuid(), z.literal("")]),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("set_participation_lead", {
    p_meeting: p.meetingId,
    p_team: p.teamId,
    p_person: p.personId || null,
  });
  finish(p.meetingId, error?.message);
}

/** E18 T8: reemplazo durante la reunión (pedir, proponer, registrar, cancelar propuesta, volver). */
export async function liveReplacement(form: FormData) {
  const { z } = await import("zod");
  const value = z
    .object({
      meetingId: z.uuid(),
      operation: z.enum(["request", "propose", "record", "cancel", "return"]),
      target: z.uuid(),
      personId: z.union([z.uuid(), z.literal("")]).optional(),
      reason: z.string().max(300).optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const person = p.personId || null;
  if ((p.operation === "propose" || p.operation === "record") && !person)
    return invalid(form, "datos");
  const { error } =
    p.operation === "request"
      ? await access.client.rpc("request_live_replacement", {
          p_assignment: p.target,
          p_reason: p.reason?.trim() || null,
        })
      : p.operation === "propose"
        ? await access.client.rpc("propose_live_replacement", {
            p_request: p.target,
            p_person: person,
          })
        : p.operation === "record"
          ? await access.client.rpc("record_live_replacement", {
              p_request: p.target,
              p_person: person,
            })
          : p.operation === "cancel"
            ? await access.client.rpc("cancel_live_replacement_proposal", {
                p_request: p.target,
              })
            : await access.client.rpc("return_live_replacement", {
                p_request: p.target,
              });
  finish(p.meetingId, error?.message);
}

/** La persona propuesta acepta o rechaza (desde Mis asignaciones o la consola). */
export async function respondLiveReplacement(form: FormData) {
  const { z } = await import("zod");
  const value = z
    .object({
      meetingId: z.uuid(),
      request: z.uuid(),
      accept: z.enum(["yes", "no"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("respond_live_replacement", {
    p_request: p.request,
    p_accept: p.accept === "yes",
  });
  finish(p.meetingId, error?.message);
}

/** E18 T10: «Reintentar carga» de la disponibilidad que no se vinculó a la reunión. */
export async function retryAvailabilityLink(form: FormData) {
  const meetingId = String(form.get("meetingId") ?? "");
  if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(meetingId))
    redirect("/cronograma");
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { data, error } = await access.client.rpc("retry_availability_link", {
    p_meeting: meetingId,
  });
  revalidateStaffing(meetingId);
  const left = Array.isArray(data)
    ? (data[0] as { pending?: number })?.pending
    : 0;
  redirect(
    `/cronograma/${meetingId}/puestos?${error ? "error=guardar" : left ? "disp=parcial" : "disp=ok"}`,
  );
}
