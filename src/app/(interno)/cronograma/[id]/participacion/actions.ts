"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import {
  participationNote,
  participationState,
  participationTarget,
} from "@/lib/cierre-participation";

const common = z.object({
  meetingId: z.uuid(),
  state: participationState,
  note: participationNote,
});
const teamInput = common.extend({ teamId: z.uuid(), personId: z.uuid() });
const nonTeamInput = common.extend({
  kind: participationTarget,
  attendeeId: z.uuid(),
});
const legacyPath = (id: string) => `/cronograma/${id}/participacion`;
const cierrePath = (id: string) => `/cronograma/${id}/cierre`;

function attendanceFields(form: FormData) {
  return {
    meetingId: form.get("meetingId"),
    state: form.get("state"),
    note: String(form.get("note") ?? "") || undefined,
  };
}

function errorPath(meetingId: unknown, code: string, cierre: boolean) {
  const id = z.uuid().safeParse(meetingId);
  if (!id.success) return "/cronograma?error=datos";
  return cierre
    ? `${cierrePath(id.data)}?asistencia=${code}`
    : `${legacyPath(id.data)}?error=${code}`;
}

const writeError = (message: string) =>
  message.includes("Forbidden") ? "permiso" : "guardar";

// Both surfaces keep the same validation and the RPC's permission check.
async function saveTeamParticipation(form: FormData, cierre: boolean) {
  const fields = attendanceFields(form);
  const parsed = teamInput.safeParse({
    ...fields,
    teamId: form.get("teamId"),
    personId: form.get("personId"),
  });
  if (!parsed.success)
    return redirect(errorPath(fields.meetingId, "datos", cierre));
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { meetingId, teamId, personId, state, note } = parsed.data;
  const { error } = await access.client.rpc("set_participation", {
    p_meeting: meetingId,
    p_team: teamId,
    p_person: personId,
    p_state: state,
    p_note: note ?? null,
  });
  if (error)
    return redirect(errorPath(meetingId, writeError(error.message), cierre));
  const old = legacyPath(meetingId);
  revalidatePath(old);
  const base = cierrePath(meetingId);
  revalidatePath(base);
  return redirect(cierre ? `${base}?asistencia=ok` : `${old}?ok=1`);
}

export async function setParticipation(form: FormData) {
  return saveTeamParticipation(form, false);
}

export async function setCierreParticipation(form: FormData) {
  return saveTeamParticipation(form, true);
}

export async function setNonTeamParticipation(form: FormData) {
  const fields = attendanceFields(form);
  const parsed = nonTeamInput.safeParse({
    ...fields,
    kind: form.get("kind"),
    attendeeId: form.get("attendeeId"),
  });
  if (!parsed.success)
    return redirect(errorPath(fields.meetingId, "datos", true));
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { meetingId, kind, attendeeId, state, note } = parsed.data;
  const { error } = await access.client.rpc("set_non_team_participation", {
    p_meeting: meetingId,
    p_kind: kind,
    p_attendee: attendeeId,
    p_state: state,
    p_note: note ?? null,
  });
  if (error)
    return redirect(errorPath(meetingId, writeError(error.message), true));
  const base = cierrePath(meetingId);
  revalidatePath(base);
  return redirect(`${base}?asistencia=ok`);
}
