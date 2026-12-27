import { redirect } from "next/navigation";

export const metadata = { title: "Portada" };

// The proxy answers this address before it gets here: the sign-in without a
// session, Inicio with one. Inicio asks for the session again on its own.
export default function Home() {
  redirect("/inicio");
}
