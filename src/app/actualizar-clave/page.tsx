import { redirect } from "next/navigation";
import { accessContext } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";
// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Nueva contraseña" };

export default async function Update() {
  const access = await accessContext();
  if (access.state === "anonymous" || access.state === "unconfigured")
    redirect("/ingresar?error=enlace");
  return (
    <div className="update-page">
      <AuthForm mode="update" accountEmail={access.user.email ?? null} />
    </div>
  );
}
