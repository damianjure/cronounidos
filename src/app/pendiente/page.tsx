import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import Link from "next/link";
import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { requestAccess } from "@/app/auth/actions";
import { LogoutForm } from "@/components/logout-form";
import { SubmitButton } from "@/components/submit-button";
export const metadata = { title: "Acceso pendiente" };

export default async function Pending({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await accessContext();
  if (a.state === "approved") redirect("/inicio");
  if (a.state === "anonymous") redirect("/ingresar");
  const params = await searchParams;
  return (
    <section className="panel auth-form">
      <h1>Tu acceso está pendiente</h1>
      <p className="muted" style={{ marginTop: 16 }}>
        Verificar el correo es el primer paso. Un administrador debe aprobar tu
        membresía para acceder al equipo.
      </p>
      <p className="muted">
        Mientras tanto podés ver la <Link href="/">agenda pública</Link>.
      </p>
      {params.error && (
        <p role="alert" className="form-message error">
          No se pudo solicitar acceso. Revisá el identificador de la
          organización.
        </p>
      )}
      {params.solicitado && (
        <p role="status" className="form-message">
          Solicitud registrada. Esperá la aprobación del administrador.
        </p>
      )}
      <form action={requestAccess}>
        <RequiredLegend />
        <label className="field">
          <RequiredLabel>Identificador de la organización</RequiredLabel>
          <input
            name="slug"
            defaultValue="unidos"
            required
            pattern="[a-z0-9-]{2,60}"
            maxLength={60}
          />
        </label>
        <SubmitButton>Solicitar acceso</SubmitButton>
      </form>
      <LogoutForm>
        <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
      </LogoutForm>
    </section>
  );
}
