import { MissingPage } from "@/components/missing-page";
import { OWN_HOME } from "@/lib/own-home";
export default function MeetingNotFound() {
  return (
    <MissingPage
      title="No encontramos esta reunión"
      description="Puede que todavía no esté publicada o que el enlace no sea válido."
      href={OWN_HOME}
      label="Ir a Inicio"
    />
  );
}
