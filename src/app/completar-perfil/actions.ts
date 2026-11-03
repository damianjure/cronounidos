"use server";
import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { profileInput } from "@/lib/profile";
import { serverClient } from "@/lib/supabase/server";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";

// The account is always the caller's own: it comes from the session, never from
// the form. Saving data does not approve the account or grant any access.
export async function completeProfile(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const access = await accessContext();
  if (access.state === "unconfigured")
    return { message: "Falta conectar Supabase. Consultá Configuración." };
  if (access.state === "anonymous") redirect("/ingresar");
  const parsed = profileInput.safeParse({
    firstName: form.get("firstName") ?? "",
    lastName: form.get("lastName") ?? "",
    phone: form.get("phone") ?? "",
  });
  if (!parsed.success)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: fieldErrors(parsed.error.issues, {
        firstName: { name: "firstName", message: "Ingresá tu nombre." },
        lastName: { name: "lastName", message: "Ingresá tu apellido." },
        phone: {
          name: "phone",
          message: "Usá entre 7 y 15 dígitos, con + o espacios si querés.",
        },
      }),
    };
  const client = await serverClient();
  const { error } = await client.rpc("complete_my_profile", {
    p_first: parsed.data.firstName,
    p_last: parsed.data.lastName,
    p_phone: parsed.data.phone,
  });
  if (error)
    return { message: "No se pudieron guardar tus datos. Intentá nuevamente." };
  redirect(access.state === "approved" ? "/inicio" : "/pendiente?perfil=1");
}
