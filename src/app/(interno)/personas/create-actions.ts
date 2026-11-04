"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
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
  const a = await requireAccess();
  if (a.state !== "approved")
    return { message: "Volvé a ingresar. Conservamos los datos." };
  const { requestId, ...payload } = data;
  const result = await a.client
    .rpc("create_directory_person", {
      p_org: a.orgId,
      p_request: requestId,
      p_data: payload,
    })
    .then(
      (result) => result,
      () => ({ data: null, error: true }),
    );
  if (result.error || !z.uuid().safeParse(result.data).success)
    return {
      message:
        "No se guardó el alta. Conservamos los datos: revisá permisos, opciones vigentes y conexión antes de reintentar.",
    };
  const personId = result.data as string;
  let invitationId: string | undefined;
  if (data.access) {
    const request = await a.client
      .from("directory_access_requests")
      .select("id")
      .eq("org_id", a.orgId)
      .eq("person_id", personId)
      .maybeSingle()
      .then(
        (result) => result,
        () => ({ data: null, error: true }),
      );
    invitationId = request.data?.id;
  }
  let message =
    "Persona, contactos y equipos guardados. No se envió ninguna invitación.";
  if (data.access && !invite)
    message =
      "Persona guardada. Acceso solicitado conservado, sin crear cuenta ni enviar correo. Podés completar la invitación desde Accesos.";
  if (invite) {
    if (invitationId) {
      const sent = await sendDirectoryInvitation(
        a.client,
        a.orgId,
        invitationId,
      ).catch(() => ({
        message:
          "Persona guardada. No se pudo confirmar el acceso; revisá la solicitud sin crear otra persona.",
      }));
      message = sent.message;
    } else
      message =
        "Persona guardada. No pudimos confirmar la solicitud de acceso; no vuelvas a crear la persona. Consultá Accesos.";
  }
  revalidatePath("/personas");
  revalidatePath("/administracion");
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
  const a = await requireAccess();
  if (a.state !== "approved") return { message: "Volvé a ingresar." };
  const result = await a.client
    .rpc("set_person_team_functions", {
      p_org: a.orgId,
      p_team: parsed.data.teamId,
      p_person: parsed.data.personId,
      p_expected: parsed.data.expected,
      p_roles: parsed.data.roles,
    })
    .then(
      (result) => result,
      () => ({ error: true }),
    );
  if (result.error)
    return {
      message:
        "No se guardaron las funciones. Conservamos la selección; recargá si otra persona cambió este equipo.",
    };
  revalidatePath("/personas");
  return {
    ok: true,
    message:
      "Funciones del equipo actualizadas. No cambian los permisos de acceso.",
  };
}
