import { SetupNotice } from "@/components/setup-notice";
import { accessContext } from "@/lib/auth";
import LogoutCleanup from "@/components/logout-cleanup";
import { LogoutForm } from "@/components/logout-form";
import { SubmitButton } from "@/components/submit-button";

// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export default async function Logout() {
  const access = await accessContext();
  if (access.state === "unconfigured") return <SetupNotice />;
  if (access.state === "approved" || access.state === "pending")
    return (
      <section className="panel auth-form">
        <h1>Cerrar sesión</h1>
        <p className="muted">
          Tocá para salir y borrar los datos locales de este dispositivo.
        </p>
        <LogoutForm>
          <SubmitButton>Cerrar sesión</SubmitButton>
        </LogoutForm>
      </section>
    );
  return <LogoutCleanup />;
}
