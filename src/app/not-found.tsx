import { MissingPage } from "@/components/missing-page";
import { OWN_HOME } from "@/lib/own-home";
export default function NotFound() {
  return (
    <MissingPage
      title="No encontramos esta página"
      description="Revisá el enlace o pedile acceso a Admin."
      href={OWN_HOME}
      label="Volver al inicio"
    />
  );
}
