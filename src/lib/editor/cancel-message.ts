import { isDbError } from "@/lib/db-errors";
import { readableError } from "@/lib/editor/model";

// Why cancelling a meeting was refused. The database rejects a meeting that
// already started live («Live revision frozen»); saying «permisos» there
// sends people looking in the wrong place.
export function cancelErrorMessage(error: {
  code?: string;
  message?: string;
}): string {
  if (isDbError(error, "meetingClosed"))
    return "La reunión ya estaba cerrada o cancelada.";
  if (isDbError(error, "liveRevisionFrozen"))
    return "Esta reunión ya empezó en vivo y no se puede cancelar. Cerrala desde el modo en vivo.";
  return readableError(error).replace(
    /^No se pudo guardar\.[^]*$/,
    "No se pudo cancelar la reunión. Revisá permisos o cambios recientes.",
  );
}

/**
 * What cancelling does, one line each. The database tells whoever has a place
 * in the published plan and did not say «No puedo» (`meeting_cancelled`) and the
 * Responsables of its teams (`team_cancelled`, only before the day passes). A
 * draft tells nobody and has no public link.
 */
export function cancelMeetingFacts({
  published,
  past,
  publicLink = true,
}: {
  published: boolean;
  past: boolean;
  /** A parallel program has none. */
  publicLink?: boolean;
}): string[] {
  const final = "No se puede deshacer; queda en el historial.";
  if (!published) return ["No se avisa a nadie: todavía no se publicó.", final];
  return [
    past
      ? "Se avisa a quienes confirmaron o están pendientes."
      : "Se avisa a quienes confirmaron o están pendientes y a los Responsables de equipo.",
    "Quien no tiene cuenta no recibe aviso.",
    ...(publicLink
      ? ["Quien tenga el enlace público va a ver que se canceló."]
      : []),
    final,
  ];
}
