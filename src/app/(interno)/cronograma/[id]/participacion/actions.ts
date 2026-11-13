"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";

// El Responsable del equipo (o Administración) registra quién trabajó; vale
// también después del cierre y ajusta la solicitud de feedback de esa persona.
const input = z.object({
  meetingId: z.uuid(),
  teamId: z.uuid(),
  personId: z.uuid(),
  state: z.enum(["worked", "partial", "not_worked"]),
  note: z.string().trim().max(200).optional(),
});
export async function setParticipation(form: FormData) {
  const parsed = input.safeParse({
    meetingId: form.get("meetingId"),
    teamId: form.get("teamId"),
    personId: form.get("personId"),
    state: form.get("state"),
    note: String(form.get("note") ?? "") || undefined,
  });
  const id = z.uuid().safeParse(form.get("meetingId"));
  if (!parsed.success)
    return id.success
      ? redirect(`/cronograma/${id.data}/participacion?error=datos`)
      : redirect("/cronograma?error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("set_participation", {
    p_meeting: parsed.data.meetingId,
    p_team: parsed.data.teamId,
    p_person: parsed.data.personId,
    p_state: parsed.data.state,
    p_note: parsed.data.note ?? null,
  });
  const base = `/cronograma/${parsed.data.meetingId}/participacion`;
  if (error)
    return redirect(
      `${base}?error=${error.message.includes("Forbidden") ? "permiso" : "guardar"}`,
    );
  revalidatePath(base);
  return redirect(`${base}?ok=1`);
}
