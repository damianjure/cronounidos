import { isDbError, type DbErrorLike } from "@/lib/db-errors";

const deniedReason = "No tenés permiso para operar esta reunión.";
const connectionReason = "Sin conexión. Revisá tu internet.";
const syncFailure =
  "No se pudo sincronizar la reunión. Revisá la conexión y reintentá. Si sigue, avisá a Admin.";

// Transport failures carry no PostgREST code, only the fetch/socket wording.
// Deliberately not bare «network» or «timeout»: server errors such as
// «canceling statement due to statement timeout» are not a lost connection.
const connectionLost =
  /fetch failed|failed to fetch|networkerror|network request failed|network (?:error|timeout)|load failed|econn\w*|enotfound|etimedout|connect timeout|socket hang up|und_err_\w+/i;

// Three causes a live read can fail for: no connection, no permission, or a
// meeting this account cannot see. The last one is deliberately the same as
// «no permission»: get_live_snapshot answers Forbidden whether the meeting
// belongs to another organization or does not exist, so the app cannot (and
// must not) tell a person that a meeting exists elsewhere.
export function liveReadFailure(error: DbErrorLike) {
  const denied = isDbError(error, "forbidden");
  const unavailable = isDbError(error, "publishedMeetingRequired");
  const offline =
    !denied && !unavailable && connectionLost.test(error.message ?? "");
  return {
    message: denied ? deniedReason : offline ? connectionReason : syncFailure,
    denied,
    unavailable,
  };
}
