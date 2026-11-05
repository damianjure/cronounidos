import { redirectSignedIn } from "@/lib/auth-pages";
import { googleAuthEnabled } from "@/lib/google-auth";
import { AuthForm } from "@/components/auth-form";
// Session-dependent pages must not freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Crear cuenta" };

export default async function Register() {
  await redirectSignedIn();
  return <AuthForm mode="signup" googleEnabled={googleAuthEnabled()} />;
}
