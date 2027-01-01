"use server";
import {
  GOOGLE_TRIP_COOKIE,
  startGoogleTrip,
  tripCookieOptions,
} from "@/lib/google-oauth";
import { cookies } from "next/headers";
import { revokedOfflineCookies } from "@/lib/offline/identity";
import { authUnavailable } from "@/lib/auth-errors";
import { googleAuthEnabled, googleAuthorizeUrl } from "@/lib/google-auth";
import { appBaseUrl, appBasePath } from "@/lib/app-path";
import { redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { accessContext, type OwnMembership } from "@/lib/auth";
import { afterPasswordPath } from "@/lib/invited-entry";
import { credentials, loginInput } from "@/lib/auth-validation";
import {
  authFailure,
  authFailureMessage,
  loginFailureMessage,
} from "@/lib/auth-errors";
import { CONFIRM_COPY, parseConfirmLink } from "@/lib/confirm-link";
import type { EmailOtpType } from "@supabase/supabase-js";
import { checkNewPassword, closeOtherSessions } from "@/lib/password-check";
import { supabaseConfig } from "@/lib/env";
import { accessRequestOrgSlug } from "@/lib/access-request";
import { fieldErrors, type FormResult } from "@/lib/ux-forms";
import { LINK_COOKIE } from "@/lib/invitations";
import { RETURN_COOKIE, afterLoginPath } from "@/lib/session-expired";
const RESET_MARK = "crono-password-reset";
export type AuthResult = FormResult;
export async function authAction(
  mode: string,
  _previous: AuthResult,
  form: FormData,
): Promise<AuthResult> {
  if (!supabaseConfig())
    return {
      message: "El servicio no está disponible por ahora. Avisá a Admin.",
    };
  if (!["login", "signup", "recover", "update"].includes(mode))
    return { message: "Operación inválida." };
  const origin = appBaseUrl(process.env.APP_URL);
  if (["signup", "recover"].includes(mode) && !origin)
    return {
      message: "Por ahora no se pueden enviar correos. Avisá a Admin.",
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
          "No se pudo enviar el correo. Reintentá.",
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
    if (error) return { message: loginFailureMessage(error) };
    redirect(afterLoginPath(form.get("volver")));
  }

  // From here on a new password is being chosen (sign-up or reset).
  const confirm = String(form.get("passwordConfirm") ?? "");
  const checkPassword = (context: { email?: string; name?: string }) =>
    checkNewPassword({ password, confirm, ...context });

  if (mode === "signup") {
    if (!credentials.shape.email.safeParse(email).success)
      return {
        message: "Revisá los campos indicados.",
        fieldErrors: { email: "Ingresá un correo válido." },
      };
    // The name is asked once, in «Completá tus datos»; until then the profile
    // keeps the database placeholder (V2 E13 · S10).
    const rejected = await checkPassword({ email });
    if (rejected) return rejected;
    const client = await serverClient();
    const jar = await cookies();
    revokedOfflineCookies().forEach((cookie) => jar.set(cookie));
    const { error } = await client.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${origin}/auth/confirm`,
      },
    });
    // A taken address answers like a new one, whatever Auth says about it.
    if (error && error.code !== "user_already_exists")
      return authFailure(
        error,
        "No se pudo registrar la cuenta. Verificá los datos. Reintentá.",
      );
    return {
      ok: true,
      message:
        "Revisá tu correo para verificar la cuenta. Si no llega, puede que ya tengas una: ingresá con Google o usá «Olvidé mi contraseña». Las cuentas nuevas las aprueba Admin.",
    };
  }

  // mode === "update": the session comes from the recovery link, so the form
  // asks for the new password only (never the email again).
  const client = await serverClient();
  const jar = await cookies();
  if (!jar.get(RESET_MARK))
    return { message: "El enlace venció. Pedí uno nuevo." };
  revokedOfflineCookies().forEach((cookie) => jar.set(cookie));
  const {
    data: { user },
    error: verificationError,
  } = await client.auth.getUser();
  if (verificationError || !user)
    return { message: "El enlace venció. Pedí uno nuevo." };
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
  // Whoever else had this account open (a lost phone, a shared computer, someone
  // who guessed the old password) is signed out; this session stays.
  await closeOtherSessions(client);
  jar.delete(RESET_MARK);
  redirect(
    await afterPasswordPath(client, user.id, jar.get(LINK_COOKIE)?.value),
  );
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
  // A Supabase outage or rate limit is not a bad link: the person can retry it.
  if (error)
    redirect(
      authUnavailable(error)
        ? "/ingresar?error=servicio"
        : "/ingresar?error=enlace",
    );
  const next = CONFIRM_COPY[link.type].next;
  // AUTH-3: only a verified recovery/invite link may reach the password form;
  // a plain open or stolen session has no such mark and must use changePassword.
  if (next === "/actualizar-clave")
    jar.set({
      name: RESET_MARK,
      value: "1",
      maxAge: 15 * 60,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  redirect(next);
}
export async function signOut() {
  const c = await serverClient();
  const { error } = await c.auth.signOut();
  const jar = await cookies();
  // Hide the offline copy either way: if the server could not close the
  // session, the person still asked to leave this device.
  revokedOfflineCookies().forEach((cookie) => jar.set(cookie));
  if (error) throw new Error("No se pudo cerrar la sesión. Reintentá.");
  redirect("/salida");
}
export async function requestAccess(_form: FormData) {
  void _form; // Server Action signature; the organization never comes from the form.
  const slug = accessRequestOrgSlug();
  if (!slug) redirect("/pendiente?error=configuracion");
  // request_access never reactivates (on conflict do nothing), so for a
  // suspended, refused or already pending membership it would change nothing and
  // «Solicitud registrada» would be false: send them to /pendiente, which
  // already says which of them they are. A lookup that fails asks for
  // nothing and says so.
  let own: OwnMembership = "none";
  try {
    const access = await accessContext();
    if (access.state === "pending") own = access.membership;
  } catch {
    redirect("/pendiente?error=solicitud");
  }
  if (own !== "none") redirect("/pendiente");
  const c = await serverClient();
  const { error } = await c.rpc("request_access", { p_slug: slug });
  if (error) redirect("/pendiente?error=solicitud");
  redirect("/pendiente?solicitado=1");
}

// «Pedir que revisen mi caso» (suspendida o no aprobada): solo deja un aviso para
// Admin. No reactiva nada; la base rechaza a quien no está suspendido.
export async function requestAccountReview(_form: FormData) {
  void _form; // Server Action signature; nothing comes from the form.
  const c = await serverClient();
  const { data, error } = await c.rpc("request_account_review");
  // «nobody»: there was no administrator to tell, so it must not say «sent».
  if (error || (data !== "sent" && data !== "already"))
    redirect("/pendiente?error=revision");
  redirect(
    data === "already"
      ? "/pendiente?revision=ya"
      : "/pendiente?revision=enviada",
  );
}

// OAuth identifica; no aprueba usuarios ni crea permisos de aplicación.
export async function googleSignIn(
  _previous: AuthResult,
  form: FormData,
): Promise<AuthResult> {
  void _previous; // Contrato de useActionState; no datos de identidad del formulario.
  if (!googleAuthEnabled())
    return { message: "El acceso con Google todavía no está habilitado." };
  const config = supabaseConfig();
  const origin = appBaseUrl(process.env.APP_URL);
  if (!config || !origin)
    return {
      message:
        "El ingreso con Google no está disponible por ahora. Avisá a Admin.",
    };
  const failed = {
    message: "No se pudo iniciar Google. Reintentá o usá tu correo.",
  };
  const trip = startGoogleTrip();
  let destination = trip?.url ?? null;
  if (!trip)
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
  // F1-19: the path to come back to survives the trip to Google in a short
  // cookie. Without a path, a leftover one from an abandoned attempt is cleared.
  const volver = afterLoginPath(form.get("volver"));
  const jar = await cookies();
  if (trip) jar.set(GOOGLE_TRIP_COOKIE, trip.cookie, tripCookieOptions());
  if (volver !== "/inicio") jar.set(RETURN_COOKIE, volver, tripCookieOptions());
  else jar.delete({ name: RETURN_COOKIE, path: appBasePath() || "/" });
  redirect(destination);
}
