"use server";
import { redirect } from "next/navigation";
import { isDbError } from "@/lib/db-errors";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { answerBack } from "@/lib/answer-back";
import {
  PAST_DATE_WARNING,
  confirmWarnings,
  isPastDate,
} from "@/lib/new-meeting-warnings";
import { requireAccess } from "@/lib/auth";
import { DEFAULT_TIMEZONE } from "@/lib/editor/model";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";
import { rehearsalErrorCode } from "@/lib/rehearsal";

// Plan 4.3 · Ensayos unificados con la reunión (DECISIONS 25/11/2026).
// «Ensayos», «Ensayos/nuevo» y «Ensayos/[id]» dejaron de existir: el ensayo se
// crea desde «Nueva reunión», invita equipos desde «Personas» de la reunión y se
// responde desde Inicio. Toda la regla vive en la base (`create_team_rehearsal`,
// `invite_team_to_rehearsal`, `cancel_rehearsal_invitation`,
// `withdraw_rehearsal_team`, `respond_rehearsal_invitation`): acá solo se valida
// la forma y se vuelve a la pantalla con un código de resultado.
async function client() {
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  return access.client;
}

const rehearsalCreateForm = z.object({
  teamId: z.uuid(),
  title: z.string().trim().min(1).max(200),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startLocalTime: z.string().regex(/^\d{2}:\d{2}$/),
});

/**
 * «Reunión de mi equipo»: las mismas tres preguntas del alta, con el equipo que
 * lo posee. Los equipos invitados en la pregunta 3 se invitan después del alta,
 * porque la invitación necesita la reunión ya creada; si una falla, la reunión
 * queda creada y se avisa desde la misma pantalla.
 */
export async function createTeamRehearsal(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const invitees: string[] = [];
  for (const raw of form.getAll("inviteTeamIds")) {
    const team = z.uuid().safeParse(raw);
    if (!team.success)
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: { inviteTeamIds: "Elegí equipos válidos." },
      };
    if (!invitees.includes(team.data)) invitees.push(team.data);
  }
  const parsed = rehearsalCreateForm.safeParse({
    teamId: form.get("teamId"),
    title: form.get("title"),
    date: form.get("date"),
    startLocalTime: form.get("startLocalTime"),
  });
  if (!parsed.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: fieldErrors(
        parsed.error.issues,
        Object.fromEntries(
          [
            ["teamId", "Elegí el equipo de la reunión."],
            ["title", "Ingresá un nombre de hasta 200 caracteres."],
            ["date", "Ingresá una fecha válida."],
            ["startLocalTime", "Ingresá una hora válida."],
          ].map(([name, message]) => [name, { name, message }]),
        ),
      ),
    };
  const c = await client();
  if (invitees.includes(parsed.data.teamId))
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: {
        inviteTeamIds: "El equipo de la reunión no se invita a sí mismo.",
      },
    };
  if (form.get("ack") !== "yes") {
    const warnings = isPastDate(parsed.data.date) ? [PAST_DATE_WARNING] : [];
    // The team's own meetings only: the general overlap check needs `plan`.
    const found = await c
      .from("meetings")
      .select("id")
      .eq("owner_team_id", parsed.data.teamId)
      .eq("date", parsed.data.date)
      .eq("start_local_time", parsed.data.startLocalTime)
      .neq("status", "cancelled")
      .limit(1);
    if (found.error)
      return {
        message:
          "No pudimos comprobar si hay otra reunión a esa hora. Reintentá en unos segundos.",
      };
    const see = found.data?.[0]?.id as string | undefined;
    if (see) warnings.push("Tu equipo ya tiene una reunión a esa hora.");
    if (warnings.length)
      return {
        message: confirmWarnings(warnings),
        fieldErrors: { overlap: "overlap", ...(see ? { see } : {}) },
      };
  }
  const { data: created, error } = await c.rpc("create_team_rehearsal", {
    p_team: parsed.data.teamId,
    p_metadata: {
      title: parsed.data.title,
      date: parsed.data.date,
      startLocalTime: parsed.data.startLocalTime,
      timezone: DEFAULT_TIMEZONE,
    },
  });
  const id = z.object({ id: z.uuid() }).safeParse(created);
  if (error || !id.success)
    return {
      message: isDbError(error, "forbidden")
        ? "Solo el Responsable de un equipo crea sus reuniones."
        : "No se pudo crear la reunión. Intentá de nuevo.",
    };
  let invited = 0;
  for (const team of invitees) {
    const result = await c.rpc("invite_team_to_rehearsal", {
      p_meeting: id.data.id,
      p_team: team,
    });
    if (!result.error) invited += 1;
  }
  revalidatePath("/cronograma");
  redirect(
    `/cronograma/${id.data.id}?creada=1&ensayo=${invited === invitees.length ? "1" : "invitaciones"}`,
  );
}

function rehearsalBack(meeting: string, code: string): never {
  revalidatePath(`/cronograma/${meeting}/personas`);
  return redirect(
    `/cronograma/${meeting}/personas?ensayo=${encodeURIComponent(code)}`,
  );
}

const rehearsalInvitationForm = z.object({
  meeting: z.uuid(),
  invitation: z.uuid(),
});

export async function inviteRehearsalTeam(form: FormData): Promise<never> {
  const parsed = z
    .object({ meeting: z.uuid(), team: z.uuid() })
    .safeParse({ meeting: form.get("meeting"), team: form.get("team") });
  if (!parsed.success) return redirect("/cronograma");
  const { error } = await (
    await client()
  ).rpc("invite_team_to_rehearsal", {
    p_meeting: parsed.data.meeting,
    p_team: parsed.data.team,
  });
  return rehearsalBack(
    parsed.data.meeting,
    error ? rehearsalErrorCode(error) : "invitacion",
  );
}

export async function cancelRehearsalInvitation(
  form: FormData,
): Promise<never> {
  const parsed = rehearsalInvitationForm.safeParse({
    meeting: form.get("meeting"),
    invitation: form.get("invitation"),
  });
  if (!parsed.success) return redirect("/cronograma");
  const { error } = await (
    await client()
  ).rpc("cancel_rehearsal_invitation", {
    p_invitation: parsed.data.invitation,
  });
  return rehearsalBack(
    parsed.data.meeting,
    error ? rehearsalErrorCode(error) : "cancelada",
  );
}

/** E18 T11: retira a un equipo que ya aceptó (la pantalla pide confirmarlo). */
export async function withdrawRehearsalTeam(form: FormData): Promise<never> {
  const parsed = rehearsalInvitationForm.safeParse({
    meeting: form.get("meeting"),
    invitation: form.get("invitation"),
  });
  if (!parsed.success) return redirect("/cronograma");
  if (form.get("confirm") !== "yes")
    return rehearsalBack(parsed.data.meeting, "confirmar");
  const { error } = await (
    await client()
  ).rpc("withdraw_rehearsal_team", {
    p_invitation: parsed.data.invitation,
  });
  return rehearsalBack(
    parsed.data.meeting,
    error ? rehearsalErrorCode(error) : "retirada",
  );
}

/** La respuesta del Responsable del equipo invitado, desde Inicio o Avisos. */
export async function respondRehearsalInvitation(
  form: FormData,
): Promise<never> {
  const parsed = z
    .object({
      invitation: z.uuid(),
      accept: z.enum(["si", "no"]),
      date: z.iso.date(),
    })
    .safeParse({
      invitation: form.get("invitation"),
      accept: form.get("accept"),
      date: form.get("date"),
    });
  if (!parsed.success) return redirect("/inicio");
  const { error } = await (
    await client()
  ).rpc("respond_rehearsal_invitation", {
    p_invitation: parsed.data.invitation,
    p_accept: parsed.data.accept === "si",
    p_date: parsed.data.date,
  });
  revalidatePath("/inicio");
  revalidatePath("/bandeja");
  return redirect(
    `${answerBack(form)}ensayo=${isDbError(error, "versionConflict") ? "fecha" : error ? "error" : parsed.data.accept === "si" ? "aceptado" : "rechazado"}`,
  );
}
