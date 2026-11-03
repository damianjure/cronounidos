"use server";
import { cookies } from "next/headers";
import { revokedOfflineCookies } from "@/lib/offline/identity";
import { googleAuthEnabled, googleAuthorizeUrl } from "@/lib/google-auth";
import { appBaseUrl } from "@/lib/app-path";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { credentials, loginInput } from "@/lib/auth-validation";
import { authFailure, authFailureMessage } from "@/lib/auth-errors";
import { CONFIRM_COPY, parseConfirmLink } from "@/lib/confirm-link";
import type { EmailOtpType } from "@supabase/supabase-js";
import { pwnedCount } from "@/lib/password-breach";
import { PASSWORD_MESSAGES, validateNewPassword } from "@/lib/password-policy";
import { supabaseConfig } from "@/lib/env";
import { accessRequestOrgSlug } from "@/lib/access-request";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";
export type AuthResult = FormResult;
export async function authAction(
  mode: string,
  _previous: AuthResult,
  form: FormData,
): Promise<AuthResult> {
  if (!supabaseConfig())
    return { message: "Falta conectar Supabase. Consultá Configuración." };
  if (!["login", "signup", "recover", "update"].includes(mode))
    return { message: "Operación inválida." };
  const origin = appBaseUrl(process.env.APP_URL);
  if (["signup", "recover"].includes(mode) && !origin)
    return {
      message: "Falta configurar APP_URL para enviar enlaces de correo.",
    };
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (mode === "recover") {
    if (!credentials.shape.email.safeParse(email).success)
      return {
        message: "Ingresá un correo válido.",
        fieldErrors: { email: "Ingresá un correo válido." },
      };
    const c = await serverClient();
    const { error } = await c.auth.resetPasswordForEmail(email, {
      redirectTo: `${origin}/auth/confirm`,
    });
    if (error)
      return {
        message: authFailureMessage(
          error,
          "No se pudo enviar el correo. Intentá nuevamente.",
        ),
      };
    return {
      ok: true,
      message: "Si existe una cuenta para ese correo, vas a recibir un enlace.",
    };
  }
  if (mode === "login") {
    const parsed = loginInput.safeParse({ email, password });
    if (!parsed.success)
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: fieldErrors(parsed.error.issues, {
          email: { name: "email", message: "Ingresá un correo válido." },
          password: { name: "password", message: "Ingresá tu contraseña." },
        }),
      };
    const client = await serverClient();
    // Changing identity hides the previous copy even if navigation is interrupted.
    const jar = await cookies();
    revokedOfflineCookies().forEach((cookie) => jar.set(cookie));
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (error)
      return {
        message: "No pudimos ingresar. Revisá el correo y la contraseña.",
      };
    redirect("/inicio");
  }

  // From here on a new password is being chosen (sign-up or reset).
  const confirm = String(form.get("passwordConfirm") ?? "");
  const rejectPassword = (
    field: "password" | "passwordConfirm",
    message: string,
  ): AuthResult => ({
    message: "Revisá los campos indicados.",
    fieldErrors: { [field]: message },
  });
  // Both checks are cheap and local; the leak lookup comes last and never blocks
  // when the service is unreachable.
  const checkPassword = async (context: { email?: string; name?: string }) => {
    const problem = validateNewPassword({ password, confirm, ...context });
    if (problem)
      return rejectPassword(problem.field, PASSWORD_MESSAGES[problem.issue]);
    const leaked = await pwnedCount(password);
    if (leaked === null) console.warn("auth.pwned_unavailable");
    if (leaked)
      return rejectPassword(
        "password",
        "Esa contraseña apareció en filtraciones de datos. Elegí otra.",
      );
    return null;
  };

  if (mode === "signup") {
    if (!credentials.shape.email.safeParse(email).success)
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: { email: "Ingresá un correo válido." },
      };
    const displayName = String(form.get("displayName") ?? "").trim();
    if (displayName.length < 2 || displayName.length > 100)
      return {
        message: "Ingresá tu nombre (entre 2 y 100 caracteres).",
        fieldErrors: {
          displayName: "Ingresá tu nombre (entre 2 y 100 caracteres).",
        },
      };
    const rejected = await checkPassword({ email, name: displayName });
    if (rejected) return rejected;
    const client = await serverClient();
    const jar = await cookies();
    revokedOfflineCookies().forEach((cookie) => jar.set(cookie));
    const { error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/auth/confirm`,
        data: { display_name: displayName },
      },
    });
    if (error)
      return authFailure(
        error,
        "No se pudo registrar la cuenta. Verificá los datos o intentá nuevamente.",
      );
    return {
      ok: true,
      message:
        "Revisá tu correo para verificar la cuenta. Después ingresá y solicitá acceso; un administrador debe aprobarlo.",
    };
  }

  // mode === "update": the session comes from the recovery link, so the form
  // asks for the new password only (never the email again).
  const client = await serverClient();
  const jar = await cookies();
  revokedOfflineCookies().forEach((cookie) => jar.set(cookie));
  const {
    data: { user },
    error: verificationError,
  } = await client.auth.getUser();
  if (verificationError || !user)
    return { message: "El enlace expiró. Solicitá uno nuevo." };
  const rejected = await checkPassword({
    email: user.email ?? undefined,
    name:
      typeof user.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : undefined,
  });
  if (rejected) return rejected;
  const { error } = await client.auth.updateUser({ password });
  if (error) return authFailure(error, "No se pudo actualizar la contraseña.");
  redirect("/inicio");
}
// The step that actually uses the one-time link. It is a form POST on purpose:
// mail scanners and previewers only GET, so they cannot spend the link.
export async function confirmLink(form: FormData) {
  if (!supabaseConfig()) redirect("/ingresar?error=configuracion");
  const link = parseConfirmLink(
    String(form.get("token_hash") ?? ""),
    String(form.get("type") ?? ""),
  );
  if (!link) redirect("/ingresar?error=enlace");
  const client = await serverClient();
  const jar = await cookies();
  // Changing identity hides the previous copy even if navigation is interrupted.
  revokedOfflineCookies().forEach((cookie) => jar.set(cookie));
  const { error } = await client.auth.verifyOtp({
    token_hash: link.tokenHash,
    type: link.type as EmailOtpType,
  });
  if (error) redirect("/ingresar?error=enlace");
  redirect(CONFIRM_COPY[link.type].next);
}
export async function signOut() {
  const c = await serverClient();
  const { error } = await c.auth.signOut();
  if (error)
    throw new Error("No se pudo cerrar la sesión. Intentá nuevamente.");
  const jar = await cookies();
  revokedOfflineCookies().forEach((cookie) => jar.set(cookie));
  redirect("/salida");
}
export async function requestAccess(_form: FormData) {
  void _form; // Server Action signature; the organization never comes from the form.
  const slug = accessRequestOrgSlug();
  if (!slug) redirect("/pendiente?error=configuracion");
  const c = await serverClient();
  const { error } = await c.rpc("request_access", { p_slug: slug });
  if (error) redirect("/pendiente?error=solicitud");
  redirect("/pendiente?solicitado=1");
}

// OAuth identifica; no aprueba usuarios ni crea permisos de aplicación.
export async function googleSignIn(
  _previous: AuthResult,
  _form: FormData,
): Promise<AuthResult> {
  void _previous; // Contrato de useActionState; no datos de identidad del formulario.
  void _form;
  if (!googleAuthEnabled())
    return { message: "El acceso con Google todavía no está habilitado." };
  const config = supabaseConfig();
  const origin = appBaseUrl(process.env.APP_URL);
  if (!config || !origin)
    return { message: "Falta configurar Supabase y APP_URL para Google." };
  const failed = {
    message: "No se pudo iniciar Google. Intentá nuevamente o usá tu correo.",
  };
  let destination: string | null = null;
  try {
    const client = await serverClient();
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback`,
        skipBrowserRedirect: true,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error || !data.url) return failed;
    destination = googleAuthorizeUrl(data.url, config.url);
  } catch {
    return failed;
  }
  if (!destination) return failed;
  redirect(destination);
}
