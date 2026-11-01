const deniedReason = "No tenés permiso para operar esta reunión.";
const connectionReason = "Sin conexión. Revisá tu internet.";
const syncFailure =
  "No se pudo sincronizar la reunión. Revisá tu conexión y permisos.";

// Transport failures carry no PostgREST code, only the fetch/socket wording.
const connectionLost =
  /fetch failed|failed to fetch|network|timed? ?out|econn|enotfound|socket hang up/i;

// Three causes a live read can fail for: no connection, no permission, or a
// meeting this account cannot see. The last one is deliberately the same as
// «no permission»: get_live_snapshot answers Forbidden whether the meeting
// belongs to another organization or does not exist, so the app cannot (and
// must not) tell a person that a meeting exists elsewhere.
export function liveReadFailure(errorMessage: string) {
  const denied = errorMessage.includes("Forbidden");
  const unavailable = errorMessage.includes("Published meeting");
  const offline = !denied && !unavailable && connectionLost.test(errorMessage);
  return {
    message: denied ? deniedReason : offline ? connectionReason : syncFailure,
    denied,
    unavailable,
  };
}
