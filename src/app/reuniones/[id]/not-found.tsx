import { MissingPage } from "@/components/missing-page";
export default function MeetingNotFound() {
  return (
    <MissingPage
      title="No encontramos esta reunión"
      description="Puede que todavía no esté publicada o que el enlace no sea válido."
      href="/"
      label="Volver a la agenda"
    />
  );
}
