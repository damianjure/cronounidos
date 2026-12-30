"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import {
  personCreateInput,
  type PersonCreateResult,
} from "@/lib/person-create-input";
import { fieldErrors } from "@/lib/ux-forms";
import { parseBirthdayParts } from "@/lib/person-create-form";
import { sendDirectoryInvitation } from "@/lib/directory-invitation";
export async function createPerson(
  _previous: PersonCreateResult,
  form: FormData,
): Promise<PersonCreateResult> {
  let teams: unknown;
  try {
    teams = JSON.parse(String(form.get("teams") || "[]"));
  } catch {
    return { message: "Revisá los equipos seleccionados." };
  }
  let levels: unknown;
  try {
    levels = JSON.parse(String(form.get("accessLevels") || "[]"));
  } catch {
    return { message: "Revisá los niveles de acceso seleccionados." };
  }
  const birthday = parseBirthdayParts({
    day: String(form.get("birthdayDay") ?? ""),
    month: String(form.get("birthdayMonth") ?? ""),
    year: String(form.get("birthdayYear") ?? ""),
  });
  if (!birthday.ok)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: { birthday: birthday.message },
    };
  const parsed = personCreateInput.safeParse({
    requestId: form.get("requestId"),
    firstName: form.get("firstName"),
    lastName: form.get("lastName"),
    active: form.get("active") === "on",
    email: form.get("email") || "",
    phone: form.get("phone") || "",
    birthday: birthday.value,
    note: form.get("note") || null,
    teams,
    access:
      form.get("accessEnabled") === "on"
        ? {
            email: form.get("accessEmail") || "",
            special: form.get("accessSpecial") || null,
            levels,
            ...(form.get("accessRole") ? { role: form.get("accessRole") } : {}),
          }
        : null,
  });
  if (!parsed.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: fieldErrors(
        parsed.error.issues,
        Object.fromEntries(
          [
            "firstName",
            "lastName",
            "email",
            "phone",
            "birthday",
            "note",
            "teams",
            "access",
          ].map((name) => [
            name,
            {
              name,
              message:
                name === "access"
                  ? "Revisá el rol especial, los niveles por equipo y el correo de acceso."
                  : name === "teams"
                    ? "Revisá equipos y funciones."
                    : "Revisá este dato y sus límites.",
            },
          ]),
        ),
      ),
    };
  const invite = form.get("intent") === "invite";
  const data = parsed.data;
  if (invite && !data.access?.email)
    return {
      message: "Indicá el correo de invitación y el acceso.",
      fieldErrors: {
        access: "Se necesita un correo de acceso válido para invitar.",
      },
    };
  const a = await requireApprovedAccess();
  if (!a)
    return {
      message: "Tu sesión venció. Ingresá de nuevo. Tus datos siguen acá.",
    };
  const { requestId, ...payload } = data;
  const result = await settle(
    a.client.rpc("create_directory_person", {
      p_org: a.orgId,
      p_request: requestId,
      p_data: payload,
    }),
    { data: null, error: true },
  );
  const refused =
    typeof result.error === "object" && result.error?.code === "42501";
  if (refused)
    return {
      message:
        "No tenés permiso para crear personas en ese equipo. Si tiene Responsable, actualizá la página y pedí el alta marcando solo ese equipo. Tus datos siguen acá.",
    };
  if (result.error || !z.uuid().safeParse(result.data).success)
    return {
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    };
  const personId = result.data as string;
  let invitationId: string | undefined;
  if (data.access) {
    const request = await settle(
      a.client
        .from("directory_access_requests")
        .select("id")
        .eq("org_id", a.orgId)
        .eq("person_id", personId)
        .maybeSingle(),
      { data: null, error: true },
    );
    invitationId = request.data?.id;
  }
  let message =
    "Persona, contactos y equipos guardados. No se envió ninguna invitación.";
  if (data.access && !invite)
    message = "Persona guardada. Falta invitarla: hacelo desde Invitaciones.";
  if (invite) {
    if (invitationId) {
      const sent = await sendDirectoryInvitation(
        a.client,
        a.orgId,
        invitationId,
      ).catch(() => ({
        message:
          "Persona guardada. No se pudo confirmar el acceso; revisá el pedido sin crear otra persona.",
      }));
      message = sent.message;
    } else
      message =
        "Persona guardada. No sabemos si salió el pedido de acceso: miralo en Invitaciones.";
  }
  revalidatePath("/personas");
  return { ok: true, personId, requestId: invitationId, message };
}

export async function saveTeamFunctions(
  _previous: PersonCreateResult,
  form: FormData,
): Promise<PersonCreateResult> {
  let expected: unknown;
  try {
    expected = JSON.parse(String(form.get("expected") || "[]"));
  } catch {
    return { message: "Selección inválida; recargá el equipo." };
  }
  const parsed = z
    .object({
      teamId: z.uuid(),
      personId: z.uuid(),
      expected: z.array(z.uuid()).max(20),
      roles: z.array(z.uuid()).max(20),
    })
    .safeParse({
      teamId: form.get("teamId"),
      personId: form.get("personId"),
      expected,
      roles: form.getAll("roleIds"),
    });
  if (!parsed.success)
    return { message: "Revisá las funciones seleccionadas." };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const result = await settle(
    a.client.rpc("set_person_team_functions", {
      p_org: a.orgId,
      p_team: parsed.data.teamId,
      p_person: parsed.data.personId,
      p_expected: parsed.data.expected,
      p_roles: parsed.data.roles,
    }),
    { error: true },
  );
  if (result.error)
    return {
      message:
        "No se guardaron las funciones. Conservamos la selección; recargá si otra persona cambió este equipo.",
    };
  revalidatePath("/personas");
  revalidatePath("/mi-area/equipo");
  return {
    ok: true,
    message:
      "Funciones del equipo actualizadas. No cambian los permisos de acceso.",
  };
}
