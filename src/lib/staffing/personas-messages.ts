import { staffingMessages } from "./model";

// «Personas» gathers forms that used to live on four screens, each with its own
// error and success codes. One sentence per code, worded to be true wherever
// the form was (the codes that meant the same thing share the same sentence).
const errors: Record<string, string> = {
  ...staffingMessages,
  permiso: "No tenés permiso para esa acción.",
  repetido: "Esa persona o grupo ya está en el bloque.",
  cerrada: "La reunión ya cerró: no se pudo guardar el cambio.",
  motivo: "El motivo debe tener entre 3 y 300 caracteres.",
};

const successes: Record<string, string> = {
  "1": "Cambios guardados.",
  pedido: "Pedido enviado al equipo.",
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
