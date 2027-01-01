"use server";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { inviteProgramAccess } from "@/app/(interno)/personas/invitaciones-actions";
import type { ApprovedAccess } from "@/lib/action-guards";
import { requireAccess } from "@/lib/auth";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";

export type TeamPersonRequestState = { error?: string; success?: string };

const refresh = () => {
  revalidatePath("/personas");
  revalidatePath("/mi-area/equipo");
  revalidatePath("/bandeja");
};
const noAccount = "Necesitás una cuenta aprobada.";
const invitationUnverified =
  "No se pudo comprobar la invitación. Revisá los pedidos de alta y las invitaciones.";

function failure(error: DbErrorLike | undefined, fallback: string) {
  if (isDbError(error, "teamWithoutResponsible"))
    return "En ese equipo no hace falta pedir: agregala directo. Actualizá la página.";
  if (isDbError(error, "requestAlreadyExists"))
    return "Ya hay un pedido pendiente para esa persona en ese equipo.";
  if (isDbError(error, "tooManyPendingRequests"))
    return "Tenés demasiados pedidos pendientes. Esperá respuestas o retirá alguno.";
  if (isDbError(error, "invitationInProgress"))
    return "Esa persona ya tiene una invitación en curso.";
  if (isDbError(error, "duplicate"))
    return "Ya hay una persona con ese nombre. Si es otra, usá «Es otra persona».";
  if (isDbError(error, "forbidden")) return "No tenés permiso para esto.";
  return fallback;
}

const askInput = z.object({
  team: z.uuid(),
  /** Someone of the directory; without it, the name of a new person. */
  person: z.uuid().nullable(),
  firstName: z.string().trim().max(100),
  lastName: z.string().trim().max(100),
  note: z.string().trim().max(500),
  /** Where the invitation goes once the team confirms. */
  email: z.string().trim().pipe(z.email().max(254)).nullable(),
  /** The same id on a retry: one request, however many taps. */
  request: z.uuid(),
});
export type TeamPersonAsk = z.input<typeof askInput>;

/** Asks a team to add someone. It creates nobody: its Responsable confirms. */
export async function askTeamPerson(
  input: TeamPersonAsk,
): Promise<TeamPersonRequestState> {
  const parsed = askInput.safeParse(input);
  if (!parsed.success)
    return {
      error: parsed.error.issues.some((issue) => issue.path[0] === "email")
        ? "Ingresá un correo válido."
        : "El pedido no es válido. Actualizá la página.",
    };
  const { team, person, firstName, lastName, note, email, request } =
    parsed.data;
  if (!person && (!firstName || !lastName))
    return { error: "Escribí el nombre y el apellido." };
  const a = await requireAccess();
  if (a.state !== "approved") return { error: noAccount };
  try {
    const { error } = await a.client.rpc("ask_team_person", {
      p_org: a.orgId,
      p_team: team,
      p_first: person ? null : firstName,
      p_last: person ? null : lastName,
      p_note: note || null,
      p_request: request,
      p_person: person,
      p_email: email,
    });
    if (error)
      return {
        error: failure(
          error,
          "No se envió el pedido. Tus datos siguen acá. Reintentá.",
        ),
      };
  } catch {
    return { error: "No se envió el pedido. Revisá la conexión y reintentá." };
  }
  refresh();
  return { success: "Pedido enviado." };
}

/**
 * The invitation of a confirmed request goes out in the name of who confirmed,
 * who may invite to that team. What failed is said: the person is already in.
 */
async function inviteConfirmed(
  client: ApprovedAccess["client"],
  request: string,
): Promise<string> {
  const { data, error } = await client
    .from("team_person_requests")
    .select("team_id,person_id,email")
    .eq("id", request)
    .maybeSingle();
  if (error || !data || (data.email && !data.person_id))
    return invitationUnverified;
  if (!data.email) return "";
  const form = new FormData();
  form.set("person", data.person_id);
  form.set("email", data.email);
  form.set("access", `collaborator:${data.team_id}`);
  const sent = await inviteProgramAccess({ message: "" }, form);
  if (!sent.ok) return `Faltó la invitación: ${sent.message}`;
  return sent.existingAccount
    ? "Ya tiene cuenta: ve el acceso la próxima vez que entre."
    : `Invitación enviada a ${data.email}.`;
}

export async function cancelTeamPersonRequest(
  _previous: TeamPersonRequestState,
  form: FormData,
): Promise<TeamPersonRequestState> {
  const a = await requireAccess();
  if (a.state !== "approved") return { error: noAccount };
  const id = z.uuid().safeParse(form.get("request"));
  if (!id.success)
    return { error: "El pedido no es válido. Actualizá la página." };
  try {
    const { error } = await a.client.rpc("cancel_team_person_request", {
      p_request: id.data,
    });
    if (error)
      return {
        error: failure(
          error,
          "No se pudo retirar. Puede que ya tenga respuesta. Actualizá la página.",
        ),
      };
  } catch {
    return { error: "No se pudo retirar. Reintentá." };
  }
  refresh();
  return { success: "Pedido retirado." };
}

export async function resolveTeamPersonRequest(
  _previous: TeamPersonRequestState,
  form: FormData,
): Promise<TeamPersonRequestState> {
  const a = await requireAccess();
  if (a.state !== "approved") return { error: noAccount };
  const parsed = z
    .object({
      request: z.uuid(),
      decision: z.enum(["accept", "reject", "accept-duplicate"]),
      note: z.string().trim().max(200),
    })
    .safeParse({
      request: form.get("request"),
      decision: form.get("decision"),
      note: form.get("note") ?? "",
    });
  if (!parsed.success)
    return { error: "El pedido no es válido. Actualizá la página." };
  const accept = parsed.data.decision !== "reject";
  try {
    const { data, error } = await a.client.rpc("resolve_team_person_request", {
      p_request: parsed.data.request,
      p_accept: accept,
      p_note: parsed.data.note || null,
      p_allow_duplicate: parsed.data.decision === "accept-duplicate",
    });
    if (error)
      return {
        error: failure(
          error,
          "No se pudo responder. Puede haber sido resuelto. Actualizá la página.",
        ),
      };
    const invitation =
      accept && data === "accepted"
        ? await inviteConfirmed(a.client, parsed.data.request).catch(
            () => invitationUnverified,
          )
        : "";
    refresh();
    if (data === "expired") return { success: "Ese pedido ya había vencido." };
    if (data === "void")
      return {
        success: "Ese pedido quedó sin efecto: ya no hacía falta confirmarlo.",
      };
    if (!accept) return { success: "Pedido rechazado." };
    if (data === "offered")
      return { success: "Confirmado. Falta que lo acepte en la app." };
    return {
      success: ["Persona agregada al equipo.", invitation]
        .filter(Boolean)
        .join(" "),
    };
  } catch {
    return { error: "No se pudo responder. Reintentá." };
  }
}
