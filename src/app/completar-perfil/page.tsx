import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { savingAsksAccess } from "@/lib/access-request";
import { isLinkToken, LINK_COOKIE } from "@/lib/invitations";
import { afterLoginPath } from "@/lib/session-expired";
import { accessContext } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/change-password-form";
import { hasPassword } from "@/lib/password-account";
import { ProfileForm } from "@/components/profile-form";
import { googlePictureUrl } from "@/lib/avatar";
import { avatarUrls } from "@/lib/profile-photo";
import { profilePrefill } from "@/lib/profile";
import { serverClient } from "@/lib/supabase/server";
import { LogoutForm } from "@/components/logout-form";
import { SubmitButton } from "@/components/submit-button";
import { TeamChoice } from "@/components/team-choice";

// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Completar perfil" };

export default async function CompleteProfile({
  searchParams,
}: {
  searchParams?: Promise<{ equipos?: string; volver?: string }>;
}) {
  const access = await accessContext();
  if (access.state === "unconfigured" || access.state === "anonymous")
    redirect("/ingresar");
  const client = await serverClient();
  const { data } = await client
    .from("profiles")
    .select(
      "display_name,first_name,last_name,phone,birth_date,avatar_path,photo_shared,profile_completed_at,person_id",
    )
    .eq("user_id", access.user.id)
    .maybeSingle();
  // Read failed or the migration is not applied yet: do not trap the person here.
  if (!data) redirect("/inicio");
  const provider =
    access.user.app_metadata?.provider === "google" ? "google" : "email";
  const again = !!data.profile_completed_at;
  const notice = (await searchParams)?.equipos;
  // Where to continue once the data is saved: the page that asked for it.
  const back = (await searchParams)?.volver;
  const volver = back ? afterLoginPath(back) : undefined;
  // An approved person with a finished profile edits it in «Mi cuenta». Someone
  // arriving from an internal page continues to it: saving is not editing.
  if (again && access.state === "approved")
    redirect(
      volver ??
        (notice ? `/cuenta?equipos=${encodeURIComponent(notice)}` : "/cuenta"),
    );
  // The birthday is not needed to ask for access: it moves to «Mi cuenta». It is
  // left out only when there is none saved, so saving never blanks a value.
  const omitBirthDate =
    !again && access.state !== "approved" && !data.birth_date;
  const linkToken = (await cookies()).get(LINK_COOKIE)?.value;
  const asksAccess = savingAsksAccess(access, linkToken);
  // Whoever carries a team link joins straight away: nobody reviews them. Not
  // the same as `asksAccess`: a request already sent is still reviewed.
  const inReview = access.state !== "approved" && !isLinkToken(linkToken);
  // Whoever came in through «Enlace para esta persona» already has a record with
  // their name: offer it instead of asking for it again.
  const record =
    !again && data.person_id
      ? (
          await client
            .from("people")
            .select("first_name,last_name")
            .eq("id", data.person_id)
            .maybeSingle()
        ).data
      : null;
  const photo = (await avatarUrls(client, [data.avatar_path])).get(
    data.avatar_path ?? "",
  );
  return (
    <section className="panel auth-form">
      {!again && !asksAccess && access.state !== "approved" && (
        <p className="auth-step">Paso 1 de 2</p>
      )}
      <h1>{again ? "Tus datos" : "Completá tus datos"}</h1>
      <p className="muted auth-copy">
        {again
          ? "Podés corregirlos cuando quieras."
          : access.state === "approved"
            ? "Tu cuenta ya está aprobada. Con estos datos tu equipo te encuentra más fácil."
            : inReview
              ? "Admin los revisa. Podés cambiarlos después."
              : "Podés cambiarlos después."}
      </p>
      <ProfileForm
        email={access.user.email ?? null}
        prefill={profilePrefill(data, provider, record)}
        provider={provider}
        avatarUrl={photo ?? null}
        googlePhoto={!data.avatar_path && !!googlePictureUrl(access.user)}
        photoShared={data.photo_shared === true}
        omitBirthDate={omitBirthDate}
        inReview={inReview}
        asksAccess={asksAccess}
        volver={volver}
      />
      <TeamChoice notice={notice} />
      {/* A pending account cannot open «Mi cuenta», so the password lives here
          (owner report: «cuenta pendiente atrapada»). Same action as Mi cuenta. */}
      {access.state !== "approved" && (
        <details>
          <summary>Cambiar la contraseña</summary>
          <p className="muted">
            {hasPassword(access.user)
              ? "Al cambiarla cerramos tus sesiones abiertas en otros dispositivos. La de este queda abierta."
              : "Todavía no tenés contraseña: entrás con Google."}
          </p>
          <ChangePasswordForm withPassword={hasPassword(access.user)} />
        </details>
      )}
      {!again && (
        <LogoutForm>
          <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
        </LogoutForm>
      )}
    </section>
  );
}
