import Link from "next/link";
import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { requestAccess } from "@/app/auth/actions";
import { accessRequestOrgSlug } from "@/lib/access-request";
import { LogoutForm } from "@/components/logout-form";
import { SubmitButton } from "@/components/submit-button";
import { profileCompletion } from "@/lib/profile";
import { serverClient } from "@/lib/supabase/server";
export default async function Pending({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await accessContext();
  if (a.state === "approved") redirect("/inicio");
  if (a.state === "anonymous") redirect("/ingresar");
  // First entry: the data the sign-in did not bring, before asking for access.
  if (a.state === "pending") {
    const { data: own } = await (
      await serverClient()
    )
      .from("profiles")
      .select("profile_completed_at")
      .eq("user_id", a.user.id)
      .maybeSingle();
    if (profileCompletion(own) === false) redirect("/completar-perfil");
  }
  const params = await searchParams;
  const configured = accessRequestOrgSlug() !== null;
  return (
    <section className="panel auth-form">
      <h1>Estamos revisando tu cuenta</h1>
      <p className="muted" style={{ marginTop: 16 }}>
        Un líder tiene que aprobarla. Te avisamos por correo.
      </p>
      {!configured || params.error === "configuracion" ? (
        <p role="status" className="form-message">
          No se puede solicitar acceso en este momento. Avisale a un líder.
        </p>
      ) : (
        params.error && (
          <p role="alert" className="form-message error">
            No se pudo solicitar acceso. Intentá nuevamente.
          </p>
        )
      )}
      {params.perfil && (
        <p role="status" className="form-message">
          Datos guardados. Ahora pedí acceso para que un líder apruebe tu
          cuenta.
        </p>
      )}
      {params.solicitado && (
        <p role="status" className="form-message">
          Solicitud registrada. Esperá la aprobación del administrador.
        </p>
      )}
      {configured && (
        <form action={requestAccess}>
          <SubmitButton>Solicitar acceso</SubmitButton>
        </form>
      )}
      <Link href="/" className="button">
        Ver agenda pública
      </Link>
      <LogoutForm>
        <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
      </LogoutForm>
    </section>
  );
}
