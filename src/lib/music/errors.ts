import { isDbError, type DbErrorKey, type DbErrorLike } from "@/lib/db-errors";
// Maps the exception text of the repertoire / material / request functions to
// a short code the pages turn into a Spanish message.
export function rpcErrorCode(error: DbErrorLike | null | undefined): string {
  const is = (...keys: DbErrorKey[]) => keys.some((k) => isDbError(error, k));
  if (is("repertoireVersionConflict", "materialVersionConflict"))
    return "conflicto";
  if (is("liveStarted")) return "vivo";
  if (is("alreadyAnswered")) return "respondido";
  // «permission denied» es el 42501 nativo de Postgres: el código lo cubre.
  if (is("forbidden")) return "permiso";
  if (is("meetingClosed")) return "cerrada";
  if (is("teamCannotAnswer")) return "sin-destinatario";
  if (is("invalidPlaylist")) return "playlist";
  if (is("invalidChords")) return "cifrado";
  if (is("invalidKey")) return "tono";
  if (is("invalidLeadVoices")) return "voces";
  if (is("invalidWorshipTeam")) return "equipo";
  if (is("invalidLeader")) return "lider";
  if (is("invalidNote")) return "nota";
  if (is("invalidLink")) return "enlace";
  if (is("emptyRepertoire")) return "vacio";
  if (is("noMaterial")) return "sin-material";
  // Deshacer: alguien guardó otro cambio después, o ya no queda nada que deshacer.
  if (is("repertoireChangedSince", "chordsChangedSince", "lyricsChangedSince"))
    return "cambio-posterior";
  if (is("nothingToUndo")) return "nada";
  return "datos";
}
/** Why a meeting no longer takes content: the live run, its end or its cancel. */
export function lockedText(status?: string) {
  if (status === "finished") return "Bloqueado: la reunión terminó.";
  if (status === "cancelled") return "Bloqueado: la reunión se canceló.";
  return "Bloqueado: el vivo ya empezó";
}

/** `errorText`, with the real reason when the caller knows the meeting's state. */
export function errorMessage(code: string, status?: string) {
  if (code === "vivo" && (status === "finished" || status === "cancelled"))
    return lockedText(status);
  return errorText[code] ?? errorText.datos;
}

export const errorText: Record<string, string> = {
  conflicto:
    "El contenido cambió desde que abriste la pantalla. Revisalo antes de volver a guardar.",
  confirmar: "Confirmá la acción para continuar.",
  vivo: "El vivo ya empezó: esto quedó bloqueado.",
  respondido: "Ese pedido ya tiene una respuesta.",
  permiso: "No tenés permiso para hacer esto.",
  cerrada: "La reunión ya está cerrada o cancelada.",
  "sin-destinatario":
    "En ese equipo nadie puede responder todavía: no se envió. Avisales por fuera de la app o elegí otro equipo.",
  playlist: "Pegá una playlist de Spotify o YouTube.",
  enlace: "Usá un enlace https válido, sin usuario ni contraseña.",
  vacio: "Agregá al menos una canción antes de compartir.",
  "sin-material": "Todavía no hay material en esa actividad.",
  parcial:
    "La canción se guardó en la biblioteca, pero no se pudo agregar al setlist.",
  "sin-reunion":
    "No hay una próxima reunión con música que puedas editar. Elegí una desde Materiales.",
  repetida:
    "Esa canción ya está en el setlist de esta reunión: no se agregó otra vez.",
  letra: "La letra no puede estar vacía ni pasar de 20000 caracteres.",
  cifrado:
    "Revisá el cifrado: los acordes van entre corchetes y cada corchete tiene que cerrarse.",
  tono: "Ese tono no existe: elegí uno de la lista.",
  voces: "Las voces van de una a tres por canción y no se repite una persona.",
  equipo:
    "Revisá el equipo del día: no se puede repetir una persona ni pasar de veinte.",
  lider:
    "Elegí a quien lidera entre las personas del equipo del día, o dejalo sin líder.",
  nota: "La aclaración no puede pasar de 500 caracteres.",
  "cambio-posterior":
    "Alguien guardó otro cambio después. Revisá lo que hay ahora antes de deshacer.",
  nada: "No hay nada para deshacer.",
  datos: "Revisá los datos y reintentá.",
};
