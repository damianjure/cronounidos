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
const cierrePath = (id: string) => `/cronograma/${id}/cierre`;

function attendanceFields(form: FormData) {
  return {
    meetingId: form.get("meetingId"),
    state: form.get("state"),
    note: String(form.get("note") ?? "") || undefined,
  };
}

function errorPath(meetingId: unknown, code: string) {
  const id = z.uuid().safeParse(meetingId);
  if (!id.success) return "/cronograma?error=datos";
  return `${cierrePath(id.data)}?asistencia=${code}`;
}

const writeError = (message: string) =>
  message.includes("Forbidden") ? "permiso" : "guardar";

export async function setCierreParticipation(form: FormData) {
  const fields = attendanceFields(form);
  const parsed = teamInput.safeParse({
    ...fields,
    teamId: form.get("teamId"),
    personId: form.get("personId"),
  });
  if (!parsed.success) return redirect(errorPath(fields.meetingId, "datos"));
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
  if (error) return redirect(errorPath(meetingId, writeError(error.message)));
  const base = cierrePath(meetingId);
  revalidatePath(base);
  return redirect(`${base}?asistencia=ok`);
}

export async function setNonTeamParticipation(form: FormData) {
  const fields = attendanceFields(form);
  const parsed = nonTeamInput.safeParse({
    ...fields,
    kind: form.get("kind"),
    attendeeId: form.get("attendeeId"),
  });
  if (!parsed.success) return redirect(errorPath(fields.meetingId, "datos"));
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
  if (error) return redirect(errorPath(meetingId, writeError(error.message)));
  const base = cierrePath(meetingId);
  revalidatePath(base);
  return redirect(`${base}?asistencia=ok`);
}
