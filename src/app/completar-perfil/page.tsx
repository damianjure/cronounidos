import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { ProfileForm } from "@/components/profile-form";
import { googlePictureUrl } from "@/lib/avatar";
import { avatarUrls } from "@/lib/profile-photo";
import { profilePrefill } from "@/lib/profile";
import { serverClient } from "@/lib/supabase/server";
import Link from "next/link";
import { LogoutForm } from "@/components/logout-form";
import { SubmitButton } from "@/components/submit-button";
import { TeamChoice } from "@/components/team-choice";

// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Completar perfil" };

export default async function CompleteProfile({
  searchParams,
}: {
  searchParams?: Promise<{ equipos?: string }>;
}) {
  const access = await accessContext();
  if (access.state === "unconfigured" || access.state === "anonymous")
    redirect("/ingresar");
  const client = await serverClient();
  const { data } = await client
    .from("profiles")
    .select(
      "display_name,first_name,last_name,phone,birth_date,avatar_path,profile_completed_at",
    )
    .eq("user_id", access.user.id)
    .maybeSingle();
  // Read failed or the migration is not applied yet: do not trap the person here.
  if (!data) redirect("/inicio");
  const provider =
    access.user.app_metadata?.provider === "google" ? "google" : "email";
  const again = !!data.profile_completed_at;
  const notice = (await searchParams)?.equipos;
  // An approved person with a finished profile edits it in «Mi cuenta».
  if (again && access.state === "approved")
    redirect(
      notice ? `/cuenta?equipos=${encodeURIComponent(notice)}` : "/cuenta",
    );
  const photo = (await avatarUrls(client, [data.avatar_path])).get(
    data.avatar_path ?? "",
  );
  return (
    <section className="panel auth-form">
      <h1>{again ? "Tus datos" : "Completá tus datos"}</h1>
      <p className="muted" style={{ marginTop: 12 }}>
        {again
          ? "Podés corregirlos cuando quieras."
          : access.state === "approved"
            ? "Tu cuenta ya está aprobada. Con estos datos tu equipo te encuentra más fácil."
            : provider === "google"
              ? "Traemos lo que Google comparte con tu permiso. Falta lo siguiente. Guardar tus datos no habilita la cuenta: Administración la revisa aparte, salvo que te hayan invitado."
              : "Es un paso corto. Guardar tus datos no habilita la cuenta: Administración la revisa aparte, salvo que te hayan invitado."}
      </p>
      <ProfileForm
        email={access.user.email ?? null}
        prefill={profilePrefill(data, provider)}
        provider={provider}
        avatarUrl={photo ?? null}
        googlePhoto={!data.avatar_path && !!googlePictureUrl(access.user)}
      />
      <TeamChoice notice={notice} />
      {again && (
        <div className="auth-links">
          <Link href="/cambiar-clave">Cambiar o agregar contraseña</Link>
        </div>
      )}
      {!again && (
        <LogoutForm>
          <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
        </LogoutForm>
      )}
    </section>
  );
}
