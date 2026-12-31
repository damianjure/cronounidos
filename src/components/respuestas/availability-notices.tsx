import { FlashToast } from "@/components/flash-toast";

const okMessages: Record<string, string> = {
  agregado: "Días guardados. Coordinación los verá al asignar.",
  quitado: "Días quitados.",
  vinculado: "Cuenta vinculada a tu persona.",
  respuesta: "Respuesta guardada.",
};
export const errorMessages: Record<string, string> = {
  rango:
    "Revisá las fechas: hasta 180 días, sin pasado y la final después de la inicial.",
  permiso: "No tenés permiso para cargar la disponibilidad de esta persona.",
  guardar:
    "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
  datos: "Elegí una persona de la lista.",
  vincular: "No se pudo vincular la cuenta. Reintentá.",
  crear: "No se pudo crear tu persona. Reintentá.",
  crear_ambiguous:
    "Tu cuenta figura en más de una organización. Pedile a Admin que la vincule.",
  crear_suggestion:
    "Ya hay una persona con tu correo verificado en el directorio. Confirmá el vínculo sugerido en lugar de crear otra.",
  crear_not_approved:
    "Tu cuenta todavía no está aprobada, así que no se puede crear tu persona.",
  crear_no_profile: "No encontramos tu perfil. Cerrá sesión y volvé a entrar.",
  crear_needs_name:
    "Falta tu nombre en el perfil. Completalo en «Completá tus datos» y volvé acá.",
  asignada:
    "Ya te asignaron en esa fecha. Hablá con quien asigna para cambiar tu respuesta.",
  noconsultada: "Esa fecha ya no está en tus consultas.",
};
/** What the last save of days said. */
export function AvailabilityNotices({
  query,
}: {
  query: { ok?: string; error?: string };
}) {
  return (
    <>
      {(query.ok === "agregado" || query.ok === "quitado") && (
        <FlashToast
          message="Disponibilidad actualizada"
          description={okMessages[query.ok]}
        />
      )}
      {query.ok &&
        query.ok !== "agregado" &&
        query.ok !== "quitado" &&
        query.ok !== "dias" &&
        okMessages[query.ok] && (
          <p className="notice" role="status">
            {okMessages[query.ok]}
          </p>
        )}
      {query.error && errorMessages[query.error] && (
        <p className="notice error" role="alert">
          {errorMessages[query.error]}
        </p>
      )}
    </>
  );
}
