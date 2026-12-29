import { dateTimeLabel } from "@/lib/date-label";
import { staffingMessages, type Overlap } from "./model";

// «Personas» gathers forms that used to live on four screens, each with its own
// error and success codes. One sentence per code, worded to be true wherever
// the form was (the codes that meant the same thing share the same sentence).
const errors: Record<string, string> = {
  ...staffingMessages,
  permiso: "No tenés permiso para esa acción.",
  repetido: "Esa persona o grupo ya está en la actividad.",
  cerrada: "La reunión ya cerró: no se pudo guardar el cambio.",
  motivo: "El motivo debe tener entre 3 y 300 caracteres.",
};

const successes: Record<string, string> = {
  "1": "Cambios guardados.",
  borrador:
    "Reemplazo guardado en borrador. Vale cuando Coordinación publique los cambios.",
  pedido: "Pedido enviado al equipo.",
  "pedido-responsable": "Pedido enviado al Responsable del equipo.",
  "pedido-coordinacion":
    "El equipo no tiene Responsable con cuenta: el pedido fue a Coordinación.",
  "pedido-administracion":
    "El pedido fue a Admin: el equipo no tiene un Responsable que pueda abrir esta reunión.",
  "pedido-propio":
    "Puesto agregado. El pedido te queda a vos, en Bandeja › Responder.",
  "pedido-cubierto":
    "Puesto agregado y cubierto: lo tomó una persona que había dicho «Puedo».",
  preguntadas: "Pregunta enviada.",
  nota: "Nota guardada.",
  "nota-asignacion": "Nota para la persona guardada.",
  responsables: "Responsables actualizados en borrador.",
  campos: "Campos guardados en borrador.",
  enlace: "Enlace agregado al borrador.",
  desvinculado: "Recurso desvinculado del borrador.",
};

export function personasError(code: string | undefined) {
  return code ? (errors[code] ?? errors.guardar) : null;
}

export function personasSuccess(code: string | undefined) {
  return code ? (successes[code] ?? successes["1"]) : null;
}

/**
 * The save message of an assignment whose person is also busy in another
 * meeting at that time; null when there is nothing to warn about.
 */
export function overlapNotice(
  overlaps: Pick<
    Overlap,
    "personId" | "personName" | "startsAt" | "justification" | "otherMeeting"
  >[],
  personId: string,
) {
  const found = overlaps.find(
    (c) => c.personId === personId && c.otherMeeting && !c.justification,
  );
  if (!found?.otherMeeting) return null;
  const { title, startsAt } = found.otherMeeting;
  const when = dateTimeLabel(
    startsAt ?? found.startsAt,
    "America/Argentina/Buenos_Aires",
  );
  const where = title ? `«${title}»` : "otra reunión";
  return `${successes["1"]} Ojo: ${found.personName} también está en ${where} el ${when}.`;
}
