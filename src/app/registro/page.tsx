import { googleAuthEnabled } from "@/lib/google-auth";
import { AuthForm } from "@/components/auth-form";
export const metadata = { title: "Crear cuenta" };

export default function Register() {
  return <AuthForm mode="signup" googleEnabled={googleAuthEnabled()} />;
}
