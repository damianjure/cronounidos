const deniedReason = "No tenés permiso para operar esta reunión.";
const syncFailure =
  "No se pudo sincronizar la reunión. Revisá tu conexión y permisos.";

export function liveReadFailure(errorMessage: string) {
  const denied = errorMessage.includes("Forbidden");
  return {
    message: denied ? deniedReason : syncFailure,
    denied,
    unavailable: errorMessage.includes("Published meeting"),
  };
}
