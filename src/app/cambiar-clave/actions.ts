"use server";
import { createClient } from "@supabase/supabase-js";
import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { authFailure } from "@/lib/auth-errors";
import { supabaseConfig } from "@/lib/env";
import { checkNewPassword, closeOtherSessions } from "@/lib/password-check";
import { hasPassword, signedInRecently } from "@/lib/password-account";
import { serverClient } from "@/lib/supabase/server";
import type { FormResult } from "@/lib/ux-forms";

// Checks the current password without touching the person's own session: a
// throwaway client signs in and then closes only that session (scope "local";
// the default scope would sign the account out everywhere).
async function currentPasswordIsRight(email: string, password: string) {
  const config = supabaseConfig();
  if (!config) return "error" as const;
  const probe = createClient(config.url, config.key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
  try {
    const { error } = await probe.auth.signInWithPassword({ email, password });
    if (!error) return "ok" as const;
    return error.code === "invalid_credentials"
      ? ("wrong" as const)
      : ("error" as const);
  } catch {
    return "error" as const;
  } finally {
    await probe.auth.signOut({ scope: "local" }).catch(() => undefined);
  }
}

export async function changePassword(
  _previous: FormResult,
  form: FormData,
): Promise<FormResult> {
  void _previous;
  const access = await accessContext();
  if (access.state === "unconfigured")
    return {
      message: "El servicio no está disponible por ahora. Avisá a Admin.",
    };
  if (access.state === "anonymous") redirect("/ingresar");
  const user = access.user;
  if (!user.email)
    return { message: "Tu cuenta no tiene un correo para cambiar la clave." };
  const current = String(form.get("current") ?? "");
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("passwordConfirm") ?? "");
  const withPassword = hasPassword(user);

  if (withPassword) {
    if (!current)
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: { current: "Ingresá tu contraseña actual." },
      };
  } else if (!signedInRecently(user)) {
    return {
      message:
        "Por seguridad, cerrá sesión, volvé a entrar con Google y probá de nuevo.",
    };
  }
  const rejected = await checkNewPassword({
    password,
    confirm,
    email: user.email,
    name:
      typeof user.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : undefined,
  });
  if (rejected) return rejected;
  if (withPassword && password === current)
    return {
      message: "Revisá los campos indicados.",
      fieldErrors: {
        password: "La nueva contraseña tiene que ser distinta de la actual.",
      },
    };
  if (withPassword) {
    const right = await currentPasswordIsRight(user.email, current);
    if (right === "wrong")
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: { current: "La contraseña actual no es correcta." },
      };
    if (right === "error")
      return {
        message: "No pudimos comprobar tu contraseña. Intentá nuevamente.",
      };
  }

  const client = await serverClient();
  const { error } = await client.auth.updateUser({ password });
  if (error) {
    if (error.code === "reauthentication_needed")
      return {
        message:
          "Por seguridad, cerrá sesión, volvé a ingresar y probá de nuevo.",
      };
    return authFailure(error, "No se pudo cambiar la contraseña.");
  }
  await closeOtherSessions(client);
  return {
    ok: true,
    message: withPassword
      ? "Listo: cambiaste tu contraseña. Cerramos las demás sesiones."
      : "Listo: ya podés ingresar también con tu correo y contraseña.",
  };
}
