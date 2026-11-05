import { redirectSignedIn } from "@/lib/auth-pages";
import { AuthForm } from "@/components/auth-form";
// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Recuperar contraseña" };

export default async function Recover() {
  await redirectSignedIn();
  return <AuthForm mode="recover" />;
}
