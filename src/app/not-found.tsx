import { MissingPage } from "@/components/missing-page";
export default function NotFound() {
  return (
    <MissingPage
      title="No encontramos esta página"
      description="Revisá el enlace o consultá con administración si necesitás acceso."
      href="/"
      label="Volver al inicio"
    />
  );
}
