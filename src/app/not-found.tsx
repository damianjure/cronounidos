import { MissingPage } from "@/components/missing-page";
export default function NotFound() {
  return (
    <MissingPage
      title="No encontramos esta página"
      description="Puede que el enlace esté mal escrito o que la página ya no exista."
      href="/"
      label="Volver al inicio"
    />
  );
}
