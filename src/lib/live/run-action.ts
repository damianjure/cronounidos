export const NOT_SENT_MESSAGE =
  "No se envió. Revisá tu conexión y volvé a intentar; las acciones no se guardan para después.";

type ActionResult = { ok: true } | { ok: false; message: string };

// One shape for every live action: clear the previous banner, call the
// server, show its rejection, say plainly when the request never arrived (the
// action is NOT queued), and re-read the screen after every attempt so what is
// shown matches the server.
export async function runLiveAction<R extends ActionResult>({
  call,
  setMessage,
  refresh,
}: {
  call: () => Promise<R>;
  setMessage: (message: string) => void;
  refresh: () => Promise<void>;
}): Promise<R | null> {
  setMessage("");
  let result: R | null = null;
  try {
    result = await call();
    if (!result.ok) setMessage(result.message);
  } catch {
    setMessage(NOT_SENT_MESSAGE);
  }
  try {
    await refresh();
  } catch {
    // refresh reports its own failure on screen; the action's outcome stands.
  }
  return result;
}
