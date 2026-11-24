import { MissingPage } from "@/components/missing-page";
export default function MeetingNotFound() {
  return (
    <MissingPage
      title="No encontramos esta reunión"
      description="Puede que la hayan borrado o cambiado de fecha. Si creés que deberías verla, pedile acceso a Admin."
      href="/inicio"
      label="Ir a Inicio"
    />
  );
}
