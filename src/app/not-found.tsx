import { MissingPage } from "@/components/missing-page";
export default function NotFound() {
  return (
    <MissingPage
      title="No encontramos esta página"
      description="Revisá el enlace o pedile acceso a Admin."
      href="/"
      label="Volver al inicio"
    />
  );
}
