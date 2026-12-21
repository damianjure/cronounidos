"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
import {
  availabilityRequest,
  unavailabilityErrors,
} from "@/lib/availability/model";
import { pickedDays } from "@/lib/availability/calendar";
import type { FormResult } from "@/lib/ux-forms";
const back = (personId: unknown) =>
  `/disponibilidad?persona=${z.uuid().safeParse(personId).success ? personId : ""}`;
// «No puedo» is the second view of the screen: its forms return to it.
const backToNo = (personId: unknown) => `${back(personId)}&dias=no`;
function databaseError(error: DbErrorLike) {
  if (isDbError(error, "invalidRange") || isDbError(error, "invalidNote"))
    return "rango";
  if (isDbError(error, "forbidden")) return "permiso";
  return "guardar";
}
function refresh() {
  for (const path of ["/disponibilidad", "/cronograma", "/inicio"])
    revalidatePath(path);
}
// Answers with the form's state on a mistake so the dates and the note stay
// where they were typed (acta L1566); only success leaves the form.
export async function addUnavailability(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const parsed = availabilityRequest.safeParse(Object.fromEntries(form));
  const url = backToNo(form.get("personId"));
  if (!parsed.success) return { message: unavailabilityErrors.rango };
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const value = parsed.data;
  const { error } = await access.client.rpc("add_unavailability", {
    p_person: value.personId,
    p_starts: value.startsOn,
    p_ends: value.endsOn,
    p_note: value.note,
  });
  if (error) return { message: unavailabilityErrors[databaseError(error)] };
  refresh();
  // `t` makes each success a different URL, so the page can remount the form empty (CONF-14).
  return redirect(`${url}&ok=agregado&t=${Date.now()}`);
}
// The calendar sends the days one by one (they are not always consecutive) and
// one note for all of them. Each day goes through the same database rule as a
// range of one day, so the permission check and the 180-day limit are the same.
export async function addUnavailabilityDays(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  const days = pickedDays.safeParse(form.getAll("dates").map(String));
  const url = backToNo(form.get("personId"));
  if (!days.success) return { message: unavailabilityErrors.rango };
  const checked = days.data.map((day) =>
    availabilityRequest.safeParse({
      personId: form.get("personId"),
      startsOn: day,
      endsOn: "",
      note: String(form.get("note") ?? ""),
    }),
  );
  const bad = checked.find((c) => !c.success);
  if (bad) return { message: unavailabilityErrors.rango };
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  let saved = 0;
  for (const c of checked) {
    if (!c.success) continue;
    const { error } = await access.client.rpc("add_unavailability", {
      p_person: c.data.personId,
      p_starts: c.data.startsOn,
      p_ends: c.data.endsOn,
      p_note: c.data.note,
    });
    if (error) {
      if (saved) refresh();
      const text = unavailabilityErrors[databaseError(error)];
      return {
        message: saved
          ? `Se guardaron ${saved} de ${checked.length} días. ${text}`
          : text,
      };
    }
    saved += 1;
  }
  refresh();
  return redirect(`${url}&ok=agregado&t=${Date.now()}`);
}
export async function removeUnavailability(form: FormData) {
  const id = z.uuid().safeParse(form.get("id"));
  const url = backToNo(form.get("personId"));
  if (!id.success) return redirect(`${url}&error=guardar`);
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("remove_unavailability", {
    p_id: id.data,
  });
  if (error) return redirect(`${url}&error=${databaseError(error)}`);
  refresh();
  return redirect(`${url}&ok=quitado`);
}
// Called by the editor before adding someone who marked the meeting day as
// unavailable. Returns a result: thrown messages are hidden in production.
export async function justifyUnavailable(
  meetingId: string,
  personId: string,
  reason: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const text = reason.trim();
  if (text.length < 3 || text.length > 300)
    return { ok: false, message: "Escribí un motivo de 3 a 300 caracteres." };
  if (
    !z.uuid().safeParse(meetingId).success ||
    !z.uuid().safeParse(personId).success
  )
    return { ok: false, message: "No se pudo registrar el motivo." };
  const access = await requireAccess();
  if (access.state !== "approved")
    return { ok: false, message: "Tu sesión no está activa." };
  const { error } = await access.client.rpc("justify_unavailable_assignment", {
    p_meeting: meetingId,
    p_person: personId,
    p_reason: text,
  });
  if (error)
    return {
      ok: false,
      message: isDbError(error, "forbidden")
        ? "No tenés permiso para asignar a esta persona."
        : "No se pudo registrar el motivo.",
    };
  return { ok: true };
}

const linkOwnInput = z.object({ personId: z.uuid() });
// No identity is accepted from the form: the database recomputes the verified
// account's suggestion when confirming, including stale/occupied-person checks.
export async function acceptOwnPersonSuggestion() {
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("accept_my_person_suggestion");
  if (error) return redirect("/disponibilidad?error=vincular");
  refresh();
  return redirect("/disponibilidad?ok=vinculado");
}

const ensureReasons = new Set([
  "ambiguous",
  "suggestion",
  "not_approved",
  "no_profile",
  "needs_name",
]);
// Retries the account's own person creation (E12 T1). The database decides:
// nothing is accepted from the form and no permission is granted.
export async function createOwnPerson() {
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { data, error } = await access.client.rpc("ensure_my_person");
  const parsed = z
    .object({ linked: z.boolean(), reason: z.string().optional() })
    .safeParse(data);
  if (error || !parsed.success) return redirect("/disponibilidad?error=crear");
  if (!parsed.data.linked) {
    const reason = parsed.data.reason ?? "";
    return redirect(
      `/disponibilidad?error=${ensureReasons.has(reason) ? `crear_${reason}` : "crear"}`,
    );
  }
  refresh();
  return redirect("/disponibilidad?ok=vinculado");
}

// An administrator links their own account to a directory person. The RPC
// enforces `administer` as well; checking first gives a clear message.
export async function linkOwnPerson(form: FormData) {
  const parsed = linkOwnInput.safeParse({ personId: form.get("personId") });
  if (!parsed.success) return redirect("/disponibilidad?error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const allowed = await permissionRpc(access.client, "has_permission", {
    p_org: access.orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (allowed.error || !allowed.data)
    return redirect("/disponibilidad?error=permiso");
  const { error } = await access.client.rpc("link_member_person", {
    p_org: access.orgId,
    p_user: access.user.id,
    p_person: parsed.data.personId,
  });
  if (error) return redirect("/disponibilidad?error=vincular");
  refresh();
  return redirect("/disponibilidad?ok=vinculado");
}

// V2 · etapa 4: consulta por fecha. Cada respuesta se guarda sola.
import {
  availabilityError,
  collectDates,
  collectFunctions,
  requestForm,
  responseForm,
} from "@/lib/availability/dates";
import { permissionRpc } from "@/lib/permission-rpc";
// No selects shown (nobody has a function) means no function is sent.
const functionsOf = (form: FormData) => {
  const picked = collectFunctions(form);
  return Object.keys(picked).length ? picked : null;
};
export async function respondAvailability(form: FormData) {
  const parsed = responseForm.safeParse({
    teamId: form.get("teamId"),
    date: form.get("date"),
    response: form.get("response"),
  });
  // Answered from Inicio or from Respuestas: the outcome is said where the
  // form was. Any other value is dropped.
  const home = form.get("volver") === "inicio";
  const fail = (code: string) =>
    redirect(
      home
        ? `/inicio?consulta=${code}`
        : `/bandeja?tab=responder&error=${code}`,
    );
  if (!parsed.success) return fail("guardar");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("respond_availability", {
    p_team: parsed.data.teamId,
    p_date: parsed.data.date,
    p_response: parsed.data.response,
  });
  if (error) return fail(availabilityError(error));
  refresh();
  return redirect(
    home ? "/inicio?consulta=ok" : "/bandeja?tab=responder&ok=respuesta",
  );
}
const askAnswer = z.object({
  meetingId: z.uuid(),
  response: z.enum(["confirmed", "unavailable", "unsure"]),
});

/** The answer to «¿Podés el …?», said where the form was. */
export async function answerAsk(form: FormData) {
  const home = form.get("volver") === "inicio";
  const done = (ok: boolean, code = "guardar") =>
    redirect(
      home
        ? `/inicio?consulta=${ok ? "ok" : code}`
        : `/bandeja?tab=responder&${ok ? "ok=respuesta" : `error=${code}`}`,
    );
  const parsed = askAnswer.safeParse({
    meetingId: form.get("meetingId"),
    response: form.get("response"),
  });
  if (!parsed.success) return done(false);
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("answer_my_ask", {
    p_meeting: parsed.data.meetingId,
    p_status: parsed.data.response,
    ...(form.get("change") === "1" && { p_change: true }),
  });
  if (error)
    return done(
      false,
      isDbError(error, "notAsked") ? "noconsultada" : "guardar",
    );
  refresh();
  return done(true);
}

export async function requestAvailability(form: FormData) {
  const teamId = String(form.get("teamId") ?? "");
  const validTeam = z.uuid().safeParse(teamId).success ? teamId : "";
  // Tanda 6: a `person` field means «Consultar» from that person's row, and
  // the answer goes back to the list.
  const asked = form.get("person");
  const row = `/mi-area/equipo?area=${validTeam}&tab=personas`;
  const url =
    asked === null ? `/disponibilidad/equipo?equipo=${validTeam}` : row;
  const refusal = (code: string) =>
    redirect(`${url}&error=${asked === null ? code : `consulta-${code}`}`);
  // A bad id is refused here: it must never widen to the whole team.
  const person = asked === null ? null : z.uuid().safeParse(asked);
  if (person && !person.success) return refusal("guardar");
  const parsed = requestForm.safeParse({ teamId, dates: collectDates(form) });
  if (!parsed.success) return refusal("fechas");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { data, error } = await access.client.rpc("request_availability", {
    p_team: parsed.data.teamId,
    p_dates: parsed.data.dates,
    p_people: person ? [person.data] : null,
    p_functions: functionsOf(form),
  });
  if (error) return refusal(availabilityError(error));
  refresh();
  if (!person) return redirect(`${url}&ok=consultada`);
  revalidatePath("/mi-area/equipo");
  // The function counts the requests it created: none means it was there.
  return redirect(`${url}&ok=${data === 0 ? "ya-consultada" : "consultada"}`);
}
// E19 T5: asking from a habitual base creates requests tagged with it, never a
// meeting or a draft.
export async function requestAvailabilityFromBase(form: FormData) {
  const teamId = String(form.get("teamId") ?? "");
  const url = `/disponibilidad/equipo?equipo=${z.uuid().safeParse(teamId).success ? teamId : ""}`;
  const base = z.uuid().safeParse(form.get("baseId"));
  const parsed = requestForm.safeParse({ teamId, dates: collectDates(form) });
  if (!parsed.success || !base.success) return redirect(`${url}&error=fechas`);
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("request_availability_for_base", {
    p_base: base.data,
    p_team: parsed.data.teamId,
    p_dates: parsed.data.dates,
    p_people: null,
    p_functions: functionsOf(form),
  });
  if (error) return redirect(`${url}&error=${availabilityError(error)}`);
  refresh();
  return redirect(`${url}&ok=consultada`);
}
export async function resendAvailability(form: FormData) {
  const teamId = z.uuid().safeParse(form.get("teamId"));
  // One button reminds every date still waiting for somebody.
  const dates = z
    .array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
    .min(1)
    .safeParse([...new Set(form.getAll("date"))]);
  if (!teamId.success || !dates.success)
    return redirect("/disponibilidad/equipo");
  const url = `/disponibilidad/equipo?equipo=${teamId.data}`;
  // How many people the screen said it was reminding (only those with an account).
  const reached = z
    .string()
    .regex(/^\d{1,3}$/)
    .safeParse(form.get("reached"));
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  for (const date of dates.data) {
    const { error } = await access.client.rpc("resend_availability", {
      p_team: teamId.data,
      p_date: date,
    });
    if (error) return redirect(`${url}&error=${availabilityError(error)}`);
  }
  refresh();
  return redirect(
    `${url}&ok=${reached.success ? `reenviada-${reached.data}` : "reenviada"}`,
  );
}

// «Días que puedo»: the person marks, on their own, the days they can serve.
export async function offerDays(form: FormData) {
  const url = back(form.get("personId"));
  const person = z.uuid().safeParse(form.get("personId"));
  const dates = collectDates(form);
  if (!person.success || dates.length === 0 || dates.length > 31)
    return redirect(`${url}&error=fechas`);
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("offer_days", {
    p_person: person.data,
    p_days: dates,
  });
  if (error) return redirect(`${url}&error=${availabilityError(error)}`);
  refresh();
  return redirect(`${url}&ok=ofrecidos`);
}
export async function removeOfferedDay(form: FormData) {
  const id = z.uuid().safeParse(form.get("id"));
  const url = back(form.get("personId"));
  if (!id.success) return redirect(`${url}&error=guardar`);
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("remove_offered_day", {
    p_id: id.data,
  });
  if (error) return redirect(`${url}&error=${availabilityError(error)}`);
  refresh();
  return redirect(`${url}&ok=quitado`);
}
