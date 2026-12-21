"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormResult } from "@/components/keep-form";
import { requireAccess } from "@/lib/auth";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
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

// A refusal stays inside the sheet and a save leaves the person where they
// were: neither one navigates.
const invalid = {
  message: "Elegí un estado válido y una nota de hasta 200 caracteres.",
};
const writeError = (error: DbErrorLike) => ({
  message: isDbError(error, "forbidden")
    ? "No tenés permiso para corregir esta participación."
    : "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
});

export async function setCierreParticipation(
  form: FormData,
): Promise<FormResult> {
  const parsed = teamInput.safeParse({
    ...attendanceFields(form),
    teamId: form.get("teamId"),
    personId: form.get("personId"),
  });
  if (!parsed.success) return invalid;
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
  if (error) return writeError(error);
  revalidatePath(cierrePath(meetingId));
  return { message: "" };
}

export async function setNonTeamParticipation(
  form: FormData,
): Promise<FormResult> {
  const parsed = nonTeamInput.safeParse({
    ...attendanceFields(form),
    kind: form.get("kind"),
    attendeeId: form.get("attendeeId"),
  });
  if (!parsed.success) return invalid;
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
  if (error) return writeError(error);
  revalidatePath(cierrePath(meetingId));
  return { message: "" };
}
