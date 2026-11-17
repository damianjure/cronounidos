import { redirect } from "next/navigation";

// The password form is now a block of «Mi cuenta»; the old address keeps working.
export const metadata = { title: "Contraseña" };

export default function ChangePassword() {
  redirect("/cuenta");
}
