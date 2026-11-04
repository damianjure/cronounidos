import { googleAuthEnabled } from "@/lib/google-auth";
import Link from "next/link";
import { AuthForm } from "@/components/auth-form";
import { supabaseConfig } from "@/lib/env";
import { SetupNotice } from "@/components/setup-notice";

export const metadata = { title: "Ingresar" };
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  return (
    <>
      {!supabaseConfig() && <SetupNotice />}
      {params.error && (
        <p className="notice error" role="alert">
          {params.error === "configuracion"
            ? "Falta conectar Supabase para verificar el enlace."
            : params.error === "google"
              ? "No se completó el acceso con Google. Intentá de nuevo o usá tu correo."
              : "El enlace no es válido o expiró. Solicitá uno nuevo."}
          {params.error !== "configuracion" && params.error !== "google" && (
            <>
              {" "}
              <Link href="/recuperar">Pedir un enlace nuevo</Link>
            </>
          )}
        </p>
      )}
      <AuthForm googleEnabled={googleAuthEnabled()} />
    </>
  );
}
