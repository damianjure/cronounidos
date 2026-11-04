import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Nueva contraseña" };
export default function Update() {
  return <AuthForm mode="update" />;
}
