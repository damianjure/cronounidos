import { redirectSignedIn } from "@/lib/auth-pages";
import { googleAuthEnabled } from "@/lib/google-auth";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { supabaseConfig } from "@/lib/env";
import { OfflineSweep } from "@/components/offline-sweep";
import { sessionNotice } from "@/lib/session-expired";
import { SetupNotice } from "@/components/setup-notice";
// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Ingresar" };

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await redirectSignedIn();
  const params = await searchParams;
  return (
    <>
      <OfflineSweep />
      <AuthForm googleEnabled={googleAuthEnabled()} returnTo={params.volver}>
        {!supabaseConfig() && <SetupNotice />}
        {sessionNotice(params.aviso) && (
          <p className="notice" role="status">
            {sessionNotice(params.aviso)}
          </p>
        )}
        {params.error && (
          <p className="notice error" role="alert">
            {params.error === "configuracion"
              ? "No se pudo verificar el enlace por ahora. Avisá a Admin."
              : params.error === "servicio"
                ? "No pudimos verificar el enlace. Sigue sirviendo: reintentá en un momento."
                : params.error === "google"
                  ? "No se completó el acceso con Google. Reintentá o usá tu correo."
                  : "El enlace no es válido o venció."}
            {!["configuracion", "google", "servicio"].includes(
              params.error,
            ) && (
              <>
                {" "}
                <Link href="/recuperar">Pedir un enlace nuevo</Link>
              </>
            )}
          </p>
        )}
      </AuthForm>
    </>
  );
}
