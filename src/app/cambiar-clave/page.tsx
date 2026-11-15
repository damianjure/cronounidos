import Link from "next/link";
import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { ChangePasswordForm } from "@/components/change-password-form";
import { LogoutForm } from "@/components/logout-form";
import { SubmitButton } from "@/components/submit-button";
import { hasPassword, signedInRecently } from "@/lib/password-account";

// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Contraseña" };

export default async function ChangePassword() {
  const access = await accessContext();
  if (access.state === "unconfigured" || access.state === "anonymous")
    redirect("/ingresar");
  const withPassword = hasPassword(access.user);
  const needsFreshGoogle = !withPassword && !signedInRecently(access.user);
  return (
    <section className="panel auth-form">
      <h1>{withPassword ? "Cambiar contraseña" : "Agregar contraseña"}</h1>
      <p className="muted" style={{ marginTop: 12 }}>
        {withPassword
          ? "Al cambiarla cerramos tus sesiones abiertas en otros dispositivos. La de este queda abierta."
          : "Hoy entrás con Google. Si querés, podés agregar una contraseña para entrar también con tu correo. Seguís pudiendo usar Google."}
      </p>
      {needsFreshGoogle ? (
        <>
          <p role="status" className="form-message">
            Por seguridad, para agregar una contraseña tenés que haber entrado
            con Google hace pocos minutos. Cerrá sesión, volvé a entrar con
            Google y probá de nuevo.
          </p>
          <LogoutForm>
            <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
          </LogoutForm>
        </>
      ) : (
        <ChangePasswordForm withPassword={withPassword} />
      )}
      <div className="auth-links">
        <Link href="/completar-perfil">Volver a mis datos</Link>
      </div>
    </section>
  );
}
