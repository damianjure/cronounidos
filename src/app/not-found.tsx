import { MissingPage } from "@/components/missing-page";
export default function NotFound() {
  return (
    <MissingPage
      title="No encontramos esta página"
      description="Puede ser que el enlace esté mal escrito o que la página ya no exista. Si necesitabas entrar a algo, pedí acceso a administración."
      href="/"
      label="Volver al inicio"
    />
  );
}
