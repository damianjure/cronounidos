"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireApprovedAccess, settle } from "@/lib/action-guards";
import { isDbError, type DbErrorLike } from "@/lib/db-errors";
import { parseBirthdayParts } from "@/lib/person-create-form";
import { birthdayInput, noteInput, plainBreaks } from "@/lib/person-private";
import type { FormResult } from "@/lib/ux-forms";

// The internal note and the birthday of the ficha. The database decides who may
// write; `expected` is the value the form was opened with, so a save made in
// the meantime is never written over.

/** `expected`: what is stored now, for the next save of the same form. */
export type PrivateResult = FormResult & { expected?: string };

const personInput = z.uuid();
const expectedBirthday = z
  .string()
  .transform((value, ctx) => {
    if (!value) return null;
    try {
      return JSON.parse(value) as unknown;
    } catch {
      ctx.addIssue({ code: "custom", message: "expected" });
      return z.NEVER;
    }
  })
  .pipe(birthdayInput.nullable());

const STALE = "No se guardó: faltan datos del formulario. Recargá la página.";
function refusal(error: DbErrorLike) {
  if (isDbError(error, "personDataChanged"))
    return "No se guardó: otra persona lo cambió recién. Recargá la página para verlo.";
  if (isDbError(error, "birthdayFromAccount"))
    return "No se guardó: la persona ya cargó su cumpleaños y vale ese.";
  if (isDbError(error, "forbidden"))
    return "No se guardó: no tenés permiso para cambiar este dato.";
  return "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.";
}

export async function savePersonNote(
  _previous: PrivateResult,
  form: FormData,
): Promise<PrivateResult> {
  const person = personInput.safeParse(form.get("personId"));
  const expected = form.get("expected");
  if (!person.success || typeof expected !== "string")
    return { message: STALE };
  const note = noteInput.safeParse(form.get("note"));
  if (!note.success)
    return {
      expected,
      message: "Revisá la nota.",
      fieldErrors: { note: "La nota admite hasta 280 caracteres." },
    };
  const a = await requireApprovedAccess();
  if (!a)
    return {
      expected,
      message: "Tu sesión venció. Ingresá de nuevo para guardar.",
    };
  const { error } = await settle(
    a.client.rpc("set_person_note_guarded", {
      p_org: a.orgId,
      p_person: person.data,
      p_note: note.data,
      p_expected: plainBreaks(expected),
    }),
    { error: { message: "" } },
  );
  if (error) return { expected, message: refusal(error) };
  revalidatePath(`/personas/${person.data}`);
  return {
    ok: true,
    expected: note.data ?? "",
    message: note.data ? "Nota guardada." : "Nota borrada.",
  };
}

export async function savePersonBirthday(
  _previous: PrivateResult,
  form: FormData,
): Promise<PrivateResult> {
  const person = personInput.safeParse(form.get("personId"));
  const sent = form.get("expected");
  const expected = expectedBirthday.safeParse(sent);
  if (!person.success || typeof sent !== "string" || !expected.success)
    return { message: STALE };
  const text = (name: string) => String(form.get(name) ?? "");
  const parts = parseBirthdayParts({
    day: text("day"),
    month: text("month"),
    year: text("year"),
  });
  const birthday = parts.ok
    ? birthdayInput.nullable().safeParse(parts.value)
    : null;
  if (!parts.ok || !birthday?.success)
    return {
      expected: sent,
      message: "Revisá el cumpleaños.",
      fieldErrors: {
        birthday: parts.ok ? "Esa fecha no existe." : parts.message,
      },
    };
  const a = await requireApprovedAccess();
  if (!a)
    return {
      expected: sent,
      message: "Tu sesión venció. Ingresá de nuevo para guardar.",
    };
  const { error } = await settle(
    a.client.rpc("set_person_birthday_guarded", {
      p_org: a.orgId,
      p_person: person.data,
      p_day: birthday.data?.day ?? null,
      p_month: birthday.data?.month ?? null,
      p_year: birthday.data?.year ?? null,
      p_expected_day: expected.data?.day ?? null,
      p_expected_month: expected.data?.month ?? null,
      p_expected_year: expected.data?.year ?? null,
    }),
    { error: { message: "" } },
  );
  if (error) return { expected: sent, message: refusal(error) };
  revalidatePath(`/personas/${person.data}`);
  return {
    ok: true,
    expected: birthday.data ? JSON.stringify(birthday.data) : "",
    message: birthday.data ? "Cumpleaños guardado." : "Cumpleaños borrado.",
  };
}
