import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { ProfileForm } from "@/components/profile-form";
import { profilePrefill } from "@/lib/profile";
import { serverClient } from "@/lib/supabase/server";
import { LogoutForm } from "@/components/logout-form";
import { SubmitButton } from "@/components/submit-button";

export default async function CompleteProfile() {
  const access = await accessContext();
  if (access.state === "unconfigured" || access.state === "anonymous")
    redirect("/ingresar");
  const client = await serverClient();
  const { data } = await client
    .from("profiles")
    .select("display_name,first_name,last_name,phone,profile_completed_at")
    .eq("user_id", access.user.id)
    .maybeSingle();
  // Read failed or the migration is not applied yet: do not trap the person here.
  if (!data) redirect("/inicio");
  const provider =
    access.user.app_metadata?.provider === "google" ? "google" : "email";
  const again = !!data.profile_completed_at;
  return (
    <section className="panel auth-form">
      <h1>{again ? "Tus datos" : "Completá tus datos"}</h1>
      <p className="muted" style={{ marginTop: 12 }}>
        {again
          ? "Podés corregirlos cuando quieras."
          : provider === "google"
            ? "Traemos lo que Google comparte con tu permiso. Falta lo siguiente. Guardar tus datos no habilita la cuenta: un líder la aprueba aparte."
            : "Es un paso corto. Guardar tus datos no habilita la cuenta: un líder la aprueba aparte."}
      </p>
      <ProfileForm
        email={access.user.email ?? null}
        prefill={profilePrefill(data, provider)}
        provider={provider}
      />
      {!again && (
        <LogoutForm>
          <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
        </LogoutForm>
      )}
    </section>
  );
}
