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
