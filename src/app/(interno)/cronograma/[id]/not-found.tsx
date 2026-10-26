import { MissingPage } from "@/components/missing-page";
export default function MeetingNotFound() {
  return (
    <MissingPage
      title="No encontramos esta reunión"
      description="Puede que se haya borrado, que el enlace no sea válido o que no tengas acceso."
      href="/cronograma"
      label="Volver al cronograma"
    />
  );
}
