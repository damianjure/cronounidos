import { errorText } from "@/lib/music/errors";

/** What «Responder» says after an answer: from `?ok=` and `?error=`. */
const GENERIC =
  "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.";
const ERRORS: Record<string, string> = {
  // Confirming a turn (confirmErrors of the old «Respuestas»).
  conflicto: "Alguien cambió esta respuesta recién. Revisala y reintentá.",
  motivo: "El motivo puede tener hasta 300 caracteres.",
  datos: GENERIC,
  guardar: GENERIC,
  // Answering a date (availabilityErrors).
  asignada:
    "Ya te asignaron en esa fecha. Hablá con quien asigna para cambiar tu respuesta.",
  noconsultada: "Esa fecha ya no está en tus consultas.",
  permiso: "No tenés permiso para responder esa consulta.",
  // Approving or rejecting a swap, now answered in this list.
  vigente:
    "Esa asignación ya no está vigente. Revisá el aviso más reciente de esa reunión.",
  "cambio-pendiente":
    "Ya hay un pedido de cambio esperando para esa asignación.",
  resuelto: "Ese pedido de cambio ya fue resuelto o la asignación cambió.",
  decide: "Este cambio lo decide el responsable del equipo.",
  disponibilidad:
    "Esa persona no puede ese día. Elegí otra o anotá el motivo en Puestos.",
  // Feedback, which shares the list now: its own codes.
  "feedback-datos":
    "Elegí una categoría y un comentario de hasta 500 caracteres.",
  "feedback-guardar":
    "No se pudo enviar. Revisá tu conexión, permisos y si la solicitud ya fue respondida.",
};

/** A repeated key reaches the page as a list: it says nothing. */
const one = (value: unknown) => (typeof value === "string" ? value : undefined);

export function responderMessages(
  query: { ok?: unknown; error?: unknown; meeting?: unknown },
  meetings: { meetingId: string; own: unknown[] }[],
): { ok?: string; error?: string } {
  const ok = one(query.ok);
  const error = one(query.error);
  const answered = meetings.find((m) => m.meetingId === one(query.meeting));
  return {
    ok: ok
      ? ({
          "1":
            answered?.own.length === 1
              ? "Respuesta guardada."
              : "Respuestas guardadas.",
          respuesta: "Respuesta guardada.",
          respondido: "Respuesta enviada.",
          nota: "Nota guardada.",
          cambio:
            "Pedido enviado. Te avisamos cuando Coordinación lo resuelva.",
          aprobado: "Cambio aprobado. Ambas personas reciben su aviso.",
          rechazado: "Pedido rechazado. Quien lo pidió recibe un aviso.",
          cancelado: "Cancelaste el pedido de cambio.",
          sumar: "Solicitud aprobada. Le avisamos a quien la pidió.",
          "no-sumar": "Solicitud rechazada. Le avisamos a quien la pidió.",
          "cuenta-igual": "La cuenta sigue sin acceso.",
          feedback: "Feedback enviado. Lo leen Admin y vos.",
          // With a team or its responsable told, they read it too.
          "feedback-avisado": "Feedback enviado.",
        }[ok] ?? "Listo.")
      : undefined,
    // Own codes first; the requests' codes (music errors) after.
    error: error ? (ERRORS[error] ?? errorText[error] ?? GENERIC) : undefined,
  };
}
