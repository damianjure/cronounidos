"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireAccess } from "@/lib/auth";
import { recordDiagnostic } from "@/lib/diagnostics";
import { SESSION_NOTICE } from "@/lib/session-expired";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
import { permissionRpc } from "@/lib/permission-rpc";
import { liveReadFailure } from "@/lib/live/errors";
import {
  loadLiveReplacements,
  showsLiveReplacements,
  type LiveReplacementSummary,
} from "@/lib/live/replacements";
import {
  liveCommand,
  liveMessageInput,
  liveSnapshot,
  type LiveSnapshot,
} from "@/lib/live/model";
export type LiveResult =
  | {
      ok: true;
      snapshot: LiveSnapshot;
      replacements?: LiveReplacementSummary[] | null;
      canStaffMeeting?: boolean;
    }
  | { ok: false; message: string; denied: boolean; unavailable?: boolean };
// «Confirmation required» tiene tres textos (y tres claves): tomar el control,
// iniciar o cerrar, o el genérico. Todas piden lo mismo: estar confirmado.
const needsConfirmation = (error: DbErrorLike) =>
  isDbError(error, "confirmationRequired") ||
  isDbError(error, "confirmationRequiredToControl") ||
  isDbError(error, "confirmationRequiredToStartOrClose");
// transition_live dice «Live version conflict» o «Request conflict».
const liveConflict = (error: DbErrorLike) =>
  isDbError(error, "liveVersionConflict") ||
  isDbError(error, "requestConflict");
// Pilot backlog: which live commands fail and why (no message text stored).
async function recordLiveError(
  access: Parameters<typeof recordDiagnostic>[0],
  area: "transition" | "control",
  name: string,
  meetingId: string,
) {
  await recordDiagnostic(
    access,
    { event: "live_action_error", area, name, meetingId },
    (await headers()).get("user-agent"),
  );
}
export async function readLive(
  id: string,
  options?: { includeReplacements?: boolean },
): Promise<LiveResult> {
  if (!z.uuid().safeParse(id).success)
    return {
      ok: false,
      message: "Reunión inválida.",
      denied: false,
      unavailable: true,
    };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE, denied: true };
  const { data, error } = await access.client.rpc("get_live_snapshot", {
    p_meeting: id,
  });
  if (error) return { ok: false, ...liveReadFailure(error) };
  const snapshot = liveSnapshot.safeParse(data);
  if (!snapshot.success)
    return {
      ok: false,
      message:
        "No se pudo leer el estado del vivo. Reintentá en unos segundos.",
      denied: false,
    };
  if (options?.includeReplacements && snapshot.data.status !== "finished") {
    const [replacements, canStaffMeeting] = await Promise.all([
      showsLiveReplacements(snapshot.data.status)
        ? loadLiveReplacements(access.client, id).catch(() => null)
        : [],
      permissionRpc(access.client, "can_staff_meeting", { p_meeting: id })
        .then(({ data, error }) => !error && data === true)
        .catch(() => false),
    ]);
    return { ok: true, snapshot: snapshot.data, replacements, canStaffMeeting };
  }
  return { ok: true, snapshot: snapshot.data };
}
const FAILED: Record<z.infer<typeof liveCommand>["command"], string> = {
  start: "No se pudo iniciar.",
  next: "No se pudo avanzar.",
  next_part: "No se pudo avanzar.",
  previous: "No se pudo volver atrás.",
  finish_block: "No se pudo finalizar la actividad.",
  close: "No se pudo cerrar la reunión.",
};
export async function operateLive(input: unknown): Promise<LiveResult> {
  const parsed = liveCommand.safeParse(input);
  if (!parsed.success)
    return { ok: false, message: "Operación inválida.", denied: false };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE, denied: true };
  const p = parsed.data;
  const { data, error } = await access.client.rpc("transition_live", {
    p_meeting: p.meetingId,
    p_version: p.version,
    p_request: p.requestId,
    p_command: p.command,
  });
  if (error) {
    const denied = isDbError(error, "forbidden");
    const leadOnly = isDbError(error, "leadOnly");
    const kind = leadOnly
      ? "lead_only"
      : isDbError(error, "anotherController")
        ? "another_controller"
        : liveConflict(error)
          ? "conflict"
          : denied
            ? "forbidden"
            : "failed";
    await recordLiveError(access, "transition", kind, p.meetingId);
    return {
      ok: false,
      message: leadOnly
        ? "Solo el Coordinador de reunión o Admin puede iniciar o cerrar la reunión."
        : needsConfirmation(error)
          ? "Para iniciar o cerrar tenés que estar confirmado en esta reunión."
          : isDbError(error, "anotherController")
            ? "Otra persona tiene el control del vivo. Tomalo para poder operar."
            : liveConflict(error)
              ? "Otra persona cambió la reunión. Mirá cómo quedó antes de seguir."
              : denied
                ? "No tenés permiso para operar esta reunión."
                : `${FAILED[p.command]} Reintentá.`,
      denied,
    };
  }
  for (const path of ["/cronograma", "/calendario", `/en-vivo/${p.meetingId}`])
    revalidatePath(path);
  // The transition is already committed: a snapshot we cannot read must not
  // throw (the screen would show nothing); ask to re-sync instead.
  const snapshot = liveSnapshot.safeParse(data);
  if (!snapshot.success)
    return {
      ok: false,
      message:
        "La acción se realizó, pero no se pudo leer el estado nuevo. Sincronizá antes de volver a operar.",
      denied: false,
    };
  return { ok: true, snapshot: snapshot.data };
}
export type LiveMessageResult = { ok: true } | { ok: false; message: string };
export async function sendLiveMessage(
  input: unknown,
): Promise<LiveMessageResult> {
  const parsed = liveMessageInput.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: "Escribí un mensaje de hasta 80 caracteres y elegí a quién.",
    };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const m = parsed.data;
  const { error } = await access.client.rpc("send_live_message", {
    p_meeting: m.meetingId,
    p_target: m.target,
    p_team: m.teamId,
    p_body: m.body,
  });
  if (error)
    return {
      ok: false,
      message: isDbError(error, "forbidden")
        ? "Solo quien opera en vivo puede enviar mensajes."
        : isDbError(error, "liveNotLive")
          ? "La reunión ya se cerró: no se pueden enviar mensajes."
          : "No se pudo enviar el mensaje. Revisá tu conexión y reintentá.",
    };
  return { ok: true };
}
export async function clearLiveMessage(
  meetingId: string,
): Promise<LiveMessageResult> {
  if (!z.uuid().safeParse(meetingId).success)
    return { ok: false, message: "Reunión inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("clear_live_message", {
    p_meeting: meetingId,
  });
  return error
    ? { ok: false, message: "No se pudo quitar el mensaje del escenario." }
    : { ok: true };
}
export type LiveCandidate = { userId: string; name: string; detail: string };
export type CandidateRead =
  { ok: true; candidates: LiveCandidate[] } | { ok: false; message: string };
const candidateRows = z.array(
  z.object({
    userId: z.uuid(),
    name: z.string(),
    detail: z.string().default(""),
  }),
);
async function readCandidates(
  meetingId: string,
  rpcName: "live_control_candidates" | "live_substitute_candidates",
): Promise<CandidateRead> {
  if (!z.uuid().safeParse(meetingId).success)
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { data, error } = await access.client.rpc(rpcName, {
    p_meeting: meetingId,
  });
  if (error)
    return {
      ok: false,
      message: isDbError(error, "forbidden")
        ? "No tenés permiso para ver esta lista."
        : "No se pudo cargar la lista. Reintentá.",
    };
  const parsed = candidateRows.safeParse(data);
  return parsed.success
    ? { ok: true, candidates: parsed.data }
    : {
        ok: false,
        message: "No se pudo cargar la lista. Reintentá.",
      };
}
// Who can receive control (E15 T9): the same rule the hand-over validates,
// without the person handing over; `detail` tells equal names apart.
export async function readLiveCandidates(
  meetingId: string,
): Promise<CandidateRead> {
  return readCandidates(meetingId, "live_control_candidates");
}
// Who can be named substitute (VIVO-1): the rule set_live_substitute validates.
export async function readSubstituteCandidates(
  meetingId: string,
): Promise<CandidateRead> {
  return readCandidates(meetingId, "live_substitute_candidates");
}
export async function handOverLive(
  meetingId: string,
  toUserId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (
    !z.uuid().safeParse(meetingId).success ||
    !z.uuid().safeParse(toUserId).success
  )
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("hand_over_live_control", {
    p_meeting: meetingId,
    p_to: toUserId,
  });
  if (error) {
    await recordLiveError(access, "control", "handover", meetingId);
    return {
      ok: false,
      message: isDbError(error, "invalidRecipient")
        ? "Solo recibe el control alguien confirmado y con permiso de vivo."
        : isDbError(error, "notController")
          ? "Ya no tenés el control del vivo."
          : isDbError(error, "forbidden")
            ? "Tu acceso no permite ceder el control: lo cede Admin o el Coordinador de reunión."
            : "No se pudo ceder el control. Revisá la conexión y reintentá. Si sigue, avisá a Admin.",
    };
  }
  revalidatePath(`/en-vivo/${meetingId}`);
  return { ok: true };
}
// E15 T9: the recipient's tap (or who offered cancelling it).
export async function answerLiveHandover(
  meetingId: string,
  answer: "accept" | "decline",
): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!z.uuid().safeParse(meetingId).success)
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { data, error } = await access.client.rpc(
    answer === "accept" ? "accept_live_handover" : "decline_live_handover",
    { p_meeting: meetingId },
  );
  if (error) {
    await recordLiveError(access, "control", "handover", meetingId);
    return {
      ok: false,
      message: "No se envió tu respuesta. Revisá la conexión y reintentá.",
    };
  }
  const parsed = z.object({ ok: z.boolean() }).safeParse(data);
  revalidatePath(`/en-vivo/${meetingId}`);
  if (!parsed.success)
    return {
      ok: false,
      message:
        "No se pudo leer la respuesta de la cesión. Sincronizá antes de volver a operar.",
    };
  if (!parsed.data.ok)
    return {
      ok: false,
      message: "Esa oferta ya venció o el control cambió de manos.",
    };
  return { ok: true };
}
export type LiveControlResult =
  { ok: true } | { ok: false; message: string; alreadyTaken?: boolean };
// The database may have applied the change but its answer cannot be read: never
// claim control that may not be held; ask the operator to re-sync first.
async function unreadControl(
  access: Parameters<typeof recordDiagnostic>[0],
  meetingId: string,
): Promise<LiveControlResult> {
  await recordLiveError(access, "control", "unreadable", meetingId);
  revalidatePath(`/en-vivo/${meetingId}`);
  return {
    ok: false,
    message:
      "No se pudo leer la respuesta del servidor. Sincronizá antes de volver a operar.",
  };
}
// `seenTakenAt` is the take instant the screen last read (etapa 10): when
// someone else took control after that, nothing changes and the caller is told.
export async function controlLive(
  meetingId: string,
  action: "take" | "release" | "accept",
  seenTakenAt?: string | null,
): Promise<LiveControlResult> {
  if (
    !z.uuid().safeParse(meetingId).success ||
    !["take", "release", "accept"].includes(action) ||
    (seenTakenAt != null && Number.isNaN(Date.parse(seenTakenAt)))
  )
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const compare = action === "take" && seenTakenAt !== undefined;
  if (action === "accept") {
    const accepted = await access.client.rpc("accept_live_offer", {
      p_meeting: meetingId,
    });
    if (accepted.error) {
      await recordLiveError(access, "control", "failed", meetingId);
      return {
        ok: false,
        message: needsConfirmation(accepted.error)
          ? "Para aceptar el control tenés que estar confirmado en esta reunión."
          : isDbError(accepted.error, "forbidden")
            ? "Tu acceso no permite aceptar el control."
            : "No se pudo aceptar el control. Revisá tu conexión y reintentá.",
      };
    }
    const parsed = z.object({ ok: z.boolean() }).safeParse(accepted.data);
    if (!parsed.success) return unreadControl(access, meetingId);
    if (!parsed.data.ok)
      return {
        ok: false,
        alreadyTaken: true,
        message: "Ya pasó el tiempo del ofrecimiento o otra persona lo tomó.",
      };
    revalidatePath(`/en-vivo/${meetingId}`);
    return { ok: true };
  }
  const { data, error } = compare
    ? await access.client.rpc("claim_live_control", {
        p_meeting: meetingId,
        p_seen_taken_at: seenTakenAt,
      })
    : await access.client.rpc(
        action === "take" ? "take_live_control" : "release_live_control",
        { p_meeting: meetingId },
      );
  if (!error && compare) {
    const claimed = z
      .object({ ok: z.boolean(), reason: z.string().optional() })
      .safeParse(data);
    if (!claimed.success) return unreadControl(access, meetingId);
    if (!claimed.data.ok) {
      const offered = claimed.data.reason === "offered_to_substitute";
      await recordLiveError(
        access,
        "control",
        offered ? "offered" : "already_taken",
        meetingId,
      );
      return {
        ok: false,
        alreadyTaken: true,
        message: offered
          ? "Se le ofreció el control al suplente: podés tomarlo en unos segundos si no responde."
          : "Otra persona ya tomó el control.",
      };
    }
  }
  if (error) {
    const forbidden = isDbError(error, "forbidden");
    await recordLiveError(
      access,
      "control",
      isDbError(error, "notController")
        ? "not_controller"
        : isDbError(error, "meetingNotRunning")
          ? "not_running"
          : forbidden
            ? "forbidden"
            : "failed",
      meetingId,
    );
    return {
      ok: false,
      message: isDbError(error, "notController")
        ? "Ya no tenés el control del vivo."
        : isDbError(error, "meetingNotRunning")
          ? "La reunión no está en curso."
          : needsConfirmation(error)
            ? "Para tomar el control tenés que estar confirmado en esta reunión."
            : forbidden
              ? "Tu acceso no permite tomar el control: esperá a que te lo cedan."
              : "No se pudo cambiar el control. Revisá la conexión y reintentá. Si sigue, avisá a Admin.",
    };
  }
  revalidatePath(`/en-vivo/${meetingId}`);
  return { ok: true };
}
// Suplente opcional, antes de empezar (null lo quita).
export async function setLiveSubstitute(
  meetingId: string,
  userId: string | null,
): Promise<LiveControlResult> {
  if (
    !z.uuid().safeParse(meetingId).success ||
    (userId !== null && !z.uuid().safeParse(userId).success)
  )
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("set_live_substitute", {
    p_meeting: meetingId,
    p_user: userId,
  });
  if (error)
    return {
      ok: false,
      message: isDbError(error, "liveAlreadyStarted")
        ? "La reunión ya empezó: el suplente no se cambia."
        : isDbError(error, "invalidSubstitute")
          ? "Esa persona no puede tomar el control del vivo."
          : "No se pudo guardar el suplente. Revisá la conexión y reintentá. Si sigue, avisá a Admin.",
    };
  revalidatePath(`/en-vivo/${meetingId}`);
  return { ok: true };
}
// E15 T4: «Interrumpir reunión». Quien decide es el servidor (can_lead_live).
export async function interruptLive(
  meetingId: string,
  action: "request" | "answer" | "confirm" | "cancel",
  choice?: "finish" | "interrupt" | null,
): Promise<LiveControlResult> {
  if (
    !z.uuid().safeParse(meetingId).success ||
    !["request", "answer", "confirm", "cancel"].includes(action) ||
    (choice != null && !["finish", "interrupt"].includes(choice)) ||
    (action === "answer" && choice == null)
  )
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc(`${action}_live_interruption`, {
    p_meeting: meetingId,
    ...(action === "answer" ? { p_answer: choice } : {}),
    ...(action === "confirm" ? { p_activity: choice ?? null } : {}),
  });
  if (error) {
    await recordLiveError(access, "control", "interruption_failed", meetingId);
    return {
      ok: false,
      message: isDbError(error, "controllerAnswerRequired")
        ? "Falta la respuesta de quien controla el vivo. Si no responde, podés confirmar pasados 2 minutos."
        : isDbError(error, "interruptionAlreadyRequested")
          ? "Ya hay una interrupción pendiente."
          : isDbError(error, "meetingNotRunning")
            ? "La reunión no está en curso."
            : isDbError(error, "noPendingInterruption")
              ? "El pedido ya no está pendiente."
              : isDbError(error, "forbidden")
                ? "No tenés permiso para esta acción."
                : "No se pudo completar. Revisá tu conexión y reintentá.",
    };
  }
  revalidatePath(`/en-vivo/${meetingId}`);
  return { ok: true };
}
// E15 T5: reanudar la reunión interrumpida o cerrarla («Cerrar reunión»).
export async function resumeLive(
  meetingId: string,
  blockId: string | null,
  remainingSeconds: number | null,
): Promise<LiveControlResult> {
  if (
    !z.uuid().safeParse(meetingId).success ||
    (blockId !== null && !z.uuid().safeParse(blockId).success) ||
    (remainingSeconds !== null &&
      !(Number.isInteger(remainingSeconds) && remainingSeconds > 0))
  )
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("resume_live", {
    p_meeting: meetingId,
    p_block: blockId,
    p_remaining: remainingSeconds,
  });
  if (error) {
    await recordLiveError(access, "control", "resume_failed", meetingId);
    return { ok: false, message: resumeFailure(error) };
  }
  revalidatePath(`/en-vivo/${meetingId}`);
  return { ok: true };
}
export async function closeInterruptedLive(
  meetingId: string,
): Promise<LiveControlResult> {
  if (!z.uuid().safeParse(meetingId).success)
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("close_interrupted_live", {
    p_meeting: meetingId,
  });
  if (error) {
    await recordLiveError(access, "control", "close_failed", meetingId);
    return { ok: false, message: resumeFailure(error) };
  }
  revalidatePath(`/en-vivo/${meetingId}`);
  return { ok: true };
}
function resumeFailure(error: DbErrorLike) {
  return isDbError(error, "meetingNotInterrupted")
    ? "La reunión ya no está interrumpida."
    : isDbError(error, "invalidRemainingTime")
      ? "El tiempo restante no puede ser menor al propuesto ni mayor a la duración planificada."
      : isDbError(error, "activityChoiceRequired")
        ? "Elegí si se continúa la actividad interrumpida o se pasa a otra."
        : isDbError(error, "invalidActivity")
          ? "Esa actividad ya no está pendiente."
          : isDbError(error, "forbidden")
            ? "No tenés permiso para esta acción."
            : "No se pudo completar. Revisá tu conexión y reintentá.";
}
// E15 T7: enviar y aplicar los cambios del programa durante el vivo.
export async function sendLiveChanges(
  meetingId: string,
): Promise<LiveControlResult> {
  if (!z.uuid().safeParse(meetingId).success)
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("send_live_changes", {
    p_meeting: meetingId,
  });
  if (error) {
    await recordLiveError(access, "control", "send_changes_failed", meetingId);
    return { ok: false, message: changesFailure(error) };
  }
  revalidatePath(`/en-vivo/${meetingId}`);
  revalidatePath(`/cronograma/${meetingId}`);
  return { ok: true };
}
export async function applyLiveChanges(
  meetingId: string,
  revisionId: string,
  includeCurrent: boolean,
): Promise<LiveControlResult> {
  if (
    !z.uuid().safeParse(meetingId).success ||
    !z.uuid().safeParse(revisionId).success ||
    typeof includeCurrent !== "boolean"
  )
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("apply_live_changes", {
    p_meeting: meetingId,
    p_revision: revisionId,
    p_include_current: includeCurrent,
  });
  if (error) {
    await recordLiveError(access, "control", "apply_changes_failed", meetingId);
    return { ok: false, message: changesFailure(error) };
  }
  revalidatePath(`/en-vivo/${meetingId}`);
  revalidatePath(`/cronograma/${meetingId}`);
  return { ok: true };
}
function changesFailure(error: DbErrorLike) {
  return isDbError(error, "anotherController")
    ? "Solo quien controla el vivo puede aplicar los cambios."
    : isDbError(error, "pendingChangesChanged")
      ? "Los cambios pendientes se actualizaron. Revisalos de nuevo."
      : isDbError(error, "currentActivityRemoved")
        ? "Los cambios quitan la actividad en curso: confirmalo para aplicarlos."
        : isDbError(error, "meetingNotRunning")
          ? "La reunión no está en curso. Reanudala para aplicar los cambios."
          : isDbError(error, "publishPermissionRequired")
            ? "Necesitás permiso de publicar para enviar cambios al vivo."
            : isDbError(error, "liveNotLive")
              ? "La reunión todavía no empezó en vivo."
              : isDbError(error, "forbidden")
                ? "No tenés permiso para esta acción."
                : "No se pudo completar. Revisá tu conexión y reintentá.";
}
// E15 T8: «Entendido» on «Ya no tenés el control».
export async function dismissControlLoss(
  meetingId: string,
): Promise<LiveControlResult> {
  if (!z.uuid().safeParse(meetingId).success)
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("dismiss_live_control_loss", {
    p_meeting: meetingId,
  });
  if (error) return { ok: false, message: "No se pudo confirmar. Reintentá." };
  return { ok: true };
}
// «Entendido» on how the own hand-over offer ended.
export async function dismissHandoverOutcome(
  meetingId: string,
): Promise<LiveControlResult> {
  if (!z.uuid().safeParse(meetingId).success)
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc("dismiss_live_handover_outcome", {
    p_meeting: meetingId,
  });
  if (error) return { ok: false, message: "No se pudo confirmar. Reintentá." };
  return { ok: true };
}
// «No puedo seguir» / «Ya puedo seguir»: the own post of a running meeting. The
// database decides whose post it is and whether somebody already accepted.
async function ownPostRequest(
  meetingId: string,
  target: string,
  fn: "request_live_replacement" | "return_live_replacement",
): Promise<LiveControlResult> {
  if (
    !z.uuid().safeParse(meetingId).success ||
    !z.uuid().safeParse(target).success
  )
    return { ok: false, message: "Operación inválida." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: SESSION_NOTICE };
  const { error } = await access.client.rpc(
    fn,
    fn === "request_live_replacement"
      ? { p_assignment: target, p_reason: null }
      : { p_request: target },
  );
  if (error)
    return {
      ok: false,
      message: isDbError(error, "replacementChanged")
        ? "Ese pedido ya se resolvió: alguien tomó tu puesto o te lo devolvieron."
        : isDbError(error, "liveNotLive") || isDbError(error, "meetingClosed")
          ? "La reunión ya no está en curso."
          : isDbError(error, "forbidden")
            ? "Ese puesto ya no es tuyo."
            : "No se guardó: tu puesto pudo haber cambiado. Reintentá.",
    };
  revalidatePath(`/cronograma/${meetingId}/personas`);
  return { ok: true };
}
export async function stepDownLive(meetingId: string, assignmentId: string) {
  return ownPostRequest(meetingId, assignmentId, "request_live_replacement");
}
export async function undoStepDownLive(meetingId: string, requestId: string) {
  return ownPostRequest(meetingId, requestId, "return_live_replacement");
}
