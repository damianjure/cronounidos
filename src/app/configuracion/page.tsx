import { redirect } from "next/navigation";

// «Configuración» now lives inside «Mi cuenta»; the old address keeps working.
export const metadata = { title: "Configuración" };

export default function Settings() {
  redirect("/cuenta");
}
