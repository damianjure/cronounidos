"use server";
import { justifyIfGiven } from "@/lib/justify-unavailable";
import { reasonLengthOk } from "@/lib/reason-length";
import { isConfirmed } from "@/lib/confirmed";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";
import { z } from "zod";
import {
  blockStaffing,
  configureRequest,
  conflicts,
  exceptionRequest,
  releaseRequest,
  requestPositionRequest,
  staffing,
  staffRequest,
  staffingMessages,
} from "@/lib/staffing/model";
import { overlapNotice } from "@/lib/staffing/personas-messages";
import { staffingPage, withQuery } from "@/lib/staffing/return-to";
import type { FormResult } from "@/lib/ux-forms";
export async function configurePosition(form: FormData) {
  const value = configureRequest.safeParse(Object.fromEntries(form));
  if (!value.success) return await invalid(form, "datos");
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
  await finish(form, p.meetingId, error);
}
const requestSent: Record<string, string> = {
  lead: "pedido-responsable",
  coordination: "pedido-coordinacion",
  admin: "pedido-administracion",
  self: "pedido-propio",
  covered: "pedido-cubierto",
};
// Coordination asks for one post of a role the team already created: the post
// is born vacant and required, with its request to the team's Responsable (or to
// Coordination, if it has none with an account). It stays open while the post is
// empty; the database works that out, so nothing here has to close it.
export async function requestPosition(form: FormData) {
  const value = requestPositionRequest.safeParse(Object.fromEntries(form));
  if (!value.success) return await invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { data, error } = await access.client.rpc("request_position", {
    p_meeting: p.meetingId,
    p_version: p.version,
    p_team: p.teamId,
    p_role: p.roleId,
  });
  if (error) return await finish(form, p.meetingId, error);
  revalidateStaffing(p.meetingId);
  redirect(
    withQuery(
      await staffingPage(form, p.meetingId),
      `ok=${requestSent[String(data)] ?? "1"}`,
    ),
  );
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
  const reason = String(form.get("unavailableReason") ?? "").trim();
  if (reason && !reasonLengthOk(reason)) return inForm("motivo");
  const { data: successor, error } = await access.client.rpc(
    reason ? "staff_meeting_position_with_reason" : "staff_meeting_position",
    {
      p_position: p.positionId,
      p_version: p.version,
      p_person: p.personId,
      p_expected: p.expected,
      p_status: p.status,
      p_responded_at: p.respondedAt,
      ...(reason ? { p_reason: reason } : {}),
    },
  );
  // The optional note for the person being assigned: the same function the
  // card uses, so the same people write it. A failure here keeps the
  // assignment (already saved) and says the note was not.
  const note = String(form.get("note") ?? "").trim();
  if (!error && note && typeof successor === "string") {
    const saved = await access.client.rpc("set_assignment_note", {
      p_assignment: successor,
      p_note: note.slice(0, 300),
    });
    if (saved.error) {
      revalidateStaffing(p.meetingId);
      return inForm("notaAsignacion");
    }
  }
  if (error)
    return await refused(form, p.meetingId, error, async () => {
      const read = await access.client.rpc("get_meeting_staffing", {
        p_meeting: p.meetingId,
      });
      const view = staffing.safeParse(read.error ? null : read.data);
      if (!view.success) return false;
      const post = view.data.teams
        .flatMap((team) => team.positions)
        .find((position) => position.id === p.positionId);
      return !post || (post.assignment?.id ?? null) !== p.expected;
    });
  // Saved. If the person is also in another meeting at that time, the page
  // says which one; a failed read keeps the plain «saved».
  const read = await access.client.rpc("get_staffing_conflicts", {
    p_meeting: p.meetingId,
  });
  const found = conflicts.safeParse(read.data);
  const busy =
    !read.error && found.success && overlapNotice(found.data, p.personId);
  return await finishInForm(
    form,
    p.meetingId,
    undefined,
    busy
      ? `ok=cruce&persona=${p.personId}`
      : form.get("back") === "equipo"
        ? `ok=asignado&puesto=${p.positionId}`
        : undefined,
  );
}
/** «Quitar del puesto»: the post is left empty; it is not a «no puede». */
export async function releasePosition(form: FormData) {
  if (!isConfirmed(form)) return await invalid(form, "datos");
  const value = releaseRequest.safeParse({
    ...Object.fromEntries(form),
    respondedAt: form.get("respondedAt") || null,
  });
  if (!value.success) return await invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("release_meeting_position", {
    p_position: p.positionId,
    p_version: p.version,
    p_expected: p.expected,
    p_status: p.status,
    p_responded_at: p.respondedAt,
  });
  await finish(form, p.meetingId, error);
}
/**
 * Coordination asks a team to fill its posts instead of loading people itself.
 * It is a «Pedido» tied to the meeting; the database decides who may send it.
 */
export async function askTeam(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const value = z
    .object({
      meetingId: z.string().uuid(),
      teamId: z.string().uuid(),
      body: z.string().trim().min(1).max(1000),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return inForm("datos");
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("create_request", {
    p_meeting: value.data.meetingId,
    p_to_team: value.data.teamId,
    p_to_user: null,
    p_body: value.data.body,
  });
  if (error)
    return inForm(
      isDbError(error, "teamCannotAnswer") ? "sinDestinatario" : "permiso",
    );
  redirect(
    withQuery(await staffingPage(form, value.data.meetingId), "ok=pedido"),
  );
}
function errorCode(error: DbErrorLike) {
  if (isDbError(error, "personUnavailable")) return "disponibilidad";
  if (isDbError(error, "invalidReason")) return "motivo";
  if (isDbError(error, "replacementChanged")) return "reemplazo";
  if (isDbError(error, "liveNotLive")) return "envivo";
  // Las RPC de dotación dicen «Staffing conflict», «Conflict changed» o
  // «Version conflict».
  return isDbError(error, "staffingConflict") ||
    isDbError(error, "conflictChanged") ||
    isDbError(error, "versionConflict")
    ? "conflicto"
    : "guardar";
}
// Invalid input goes back to the page with a code the page explains: a thrown
// message never reaches the browser in production.
async function invalid(form: FormData, code: string) {
  const id = String(form.get("meetingId") ?? "");
  redirect(
    /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(id)
      ? withQuery(await staffingPage(form, id), `error=${code}`)
      : "/cronograma",
  );
}
function revalidateStaffing(id: string) {
  for (const path of [
    "/mi-area",
    "/calendario",
    "/cobertura",
    "/cronograma",
    `/cronograma/${id}/personas`,
  ])
    revalidatePath(path);
}
// The forms with free text keep the person on the form with the message, so
// the reason they typed is not lost (acta L1566). Only success leaves.
const inForm = (code: string): FormResult => ({
  message: staffingMessages[code] ?? staffingMessages.guardar,
});
/**
 * A refusal answered in the form. When somebody else saved first, the page is
 * read again so the form carries the new version and the next try can work.
 * If the place itself changed hands its sheet closes, so the page says why.
 */
async function refused(
  form: FormData,
  id: string,
  error: DbErrorLike,
  changedHands: () => Promise<boolean> = async () => false,
): Promise<FormResult> {
  const code = errorCode(error);
  if (code !== "conflicto") return inForm(code);
  revalidateStaffing(id);
  if (await changedHands())
    return redirect(withQuery(await staffingPage(form, id), "error=conflicto"));
  return inForm(code);
}
async function finishInForm(
  form: FormData,
  id: string,
  error?: DbErrorLike | null,
  done = "ok=1",
): Promise<FormResult> {
  if (error) return await refused(form, id, error);
  revalidateStaffing(id);
  return redirect(withQuery(await staffingPage(form, id), done));
}
async function finish(form: FormData, id: string, error?: DbErrorLike | null) {
  revalidateStaffing(id);
  redirect(
    withQuery(
      await staffingPage(form, id),
      error ? `error=${errorCode(error)}` : "ok=1",
    ),
  );
}

export async function justifyConflict(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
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
  return await finishInForm(form, p.meetingId, error);
}

export async function adjustPosition(form: FormData) {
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
  if (!value.success) return await invalid(form, "confirmar");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("adjust_meeting_position", {
    p_position: p.positionId,
    p_version: p.version,
    p_priority: p.priority,
    p_remove: p.operation === "remove",
  });
  await finish(form, p.meetingId, error);
}

export async function replaceBlockPerson(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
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
  const reason = String(form.get("unavailableReason") ?? "").trim();
  if (reason && !reasonLengthOk(reason)) return inForm("motivo");
  const { error } = await access.client.rpc(
    reason ? "replace_block_person_with_reason" : "replace_block_person",
    {
      p_meeting: p.meetingId,
      p_version: p.version,
      p_assignment: p.assignmentId,
      p_person: p.personId,
      ...(reason ? { p_reason: reason } : {}),
    },
  );
  if (error)
    return await refused(form, p.meetingId, error, async () => {
      const read = await access.client.rpc("get_block_staffing", {
        p_meeting: p.meetingId,
      });
      const people = blockStaffing.safeParse(read.error ? null : read.data);
      return (
        people.success && !people.data.some((a) => a.id === p.assignmentId)
      );
    });
  return await finishInForm(form, p.meetingId, undefined, "ok=borrador");
}

/** Responsable de participación del equipo en esta reunión (E17 T11). Vacío lo deja sin elegir. */
/** «¿Vos también vas a servir?», answered by the Responsable for themselves. */
export async function setLeadService(form: FormData) {
  const value = z
    .object({
      meetingId: z.uuid(),
      teamId: z.uuid(),
      serves: z.enum(["si", "no"]),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return await invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("set_meeting_lead_service", {
    p_meeting: p.meetingId,
    p_team: p.teamId,
    p_serves: p.serves === "si",
  });
  if (error && isDbError(error, "alreadyAssigned"))
    return await invalid(form, "lugar");
  await finish(form, p.meetingId, error);
}
export async function setParticipationLead(form: FormData) {
  const value = z
    .object({
      meetingId: z.uuid(),
      teamId: z.uuid(),
      personId: z.union([z.uuid(), z.literal("")]),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return await invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("set_participation_lead", {
    p_meeting: p.meetingId,
    p_team: p.teamId,
    p_person: p.personId || null,
  });
  await finish(form, p.meetingId, error);
}

/** «Quién hace Talkback»; an empty person leaves it unset. */
export async function setMeetingTalkback(form: FormData) {
  const value = z
    .object({
      meetingId: z.uuid(),
      personId: z.union([z.uuid(), z.literal("")]),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return await invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("set_meeting_talkback", {
    p_meeting: p.meetingId,
    p_person: p.personId || null,
  });
  await finish(form, p.meetingId, error);
}

/** E18 T8: reemplazo durante la reunión (pedir, proponer, registrar, cancelar propuesta, volver). */
export async function liveReplacement(form: FormData) {
  const value = z
    .object({
      meetingId: z.uuid(),
      operation: z.enum(["request", "propose", "record", "cancel", "return"]),
      target: z.uuid(),
      personId: z.union([z.uuid(), z.literal("")]).optional(),
      reason: z.string().max(300).optional(),
    })
    .safeParse(Object.fromEntries(form));
  if (!value.success) return await invalid(form, "datos");
  const p = value.data;
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const person = p.personId || null;
  if ((p.operation === "propose" || p.operation === "record") && !person)
    return await invalid(form, "datos");
  // Same reason as assigning: someone who marked the day can still be chosen.
  if (person) {
    const rejected = await justifyIfGiven(
      access.client,
      p.meetingId,
      person,
      form.get("unavailableReason"),
    );
    if (rejected) return await finish(form, p.meetingId, rejected);
  }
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
  await finish(form, p.meetingId, error);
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
    `${await staffingPage(form, meetingId)}?${error ? "error=guardar" : left ? "disp=parcial" : "disp=ok"}`,
  );
}

/** «Preguntar a N personas»: a second tap finds nobody left to ask. */
export async function askPeople(form: FormData) {
  const meetingId = String(form.get("meetingId") ?? "");
  if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(meetingId))
    redirect("/cronograma");
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { error } = await access.client.rpc("ask_meeting_people", {
    p_meeting: meetingId,
  });
  revalidateStaffing(meetingId);
  redirect(
    `/cronograma/${meetingId}/personas?${error ? "error=guardar" : "ok=preguntadas"}`,
  );
}

/** «Deshacer» lo que la reunión en borrador cargó sola. */
export async function undoAutoLoad(form: FormData) {
  const meetingId = String(form.get("meetingId") ?? "");
  if (!/^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(meetingId))
    redirect("/cronograma");
  const access = await requireAccess();
  if (access.state !== "approved") redirect("/ingresar");
  const { data, error } = await access.client.rpc("undo_auto_load", {
    p_meeting: meetingId,
  });
  revalidateStaffing(meetingId);
  const removed = typeof data === "number" ? data : 0;
  redirect(
    `${await staffingPage(form, meetingId)}?${error ? "error=guardar" : `quitadas=${removed}`}`,
  );
}
