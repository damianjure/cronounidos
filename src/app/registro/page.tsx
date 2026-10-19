import { googleAuthEnabled } from "@/lib/google-auth";
import { AuthForm } from "@/components/auth-form";
export default function Register() {
  return <AuthForm mode="signup" googleEnabled={googleAuthEnabled()} />;
}
