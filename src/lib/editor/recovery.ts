import type { EditorSnapshot } from "./model";

type Result =
  { ok: true; snapshot: EditorSnapshot } | { ok: false; message: string };

export const NETWORK_MESSAGE =
  "No hay conexión con el servidor. Revisá tu conexión y volvé a intentar.";

export const isNetworkError = (error: unknown) =>
  error instanceof TypeError ||
  (error instanceof Error &&
    /failed to fetch|network ?error|load failed|fetch failed/i.test(
      error.message,
    ));

// A save or publish whose answer never arrived may still have been written.
// Before reporting anything, ask the server what is stored: if the next
// version (and, for publishing, a new published revision) is there, the write
// landed and this is a success. Throws a Spanish message otherwise.
export async function saveWithRecovery({
  send,
  read,
  sent,
  publish,
}: {
  send: () => Promise<Result>;
  read: () => Promise<Result>;
  sent: EditorSnapshot;
  publish: boolean;
}): Promise<EditorSnapshot> {
  let answer: Result;
  try {
    answer = await send();
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    let stored: Result;
    try {
      stored = await read();
    } catch {
      throw new Error(
        `${NETWORK_MESSAGE} No pudimos confirmar si ${publish ? "se publicó" : "se guardó"}: recargá la página para ver el estado real antes de repetirlo.`,
      );
    }
    if (!stored.ok) throw new Error(stored.message);
    const s = stored.snapshot;
    const landed = publish
      ? s.publishedRevisionId !== sent.publishedRevisionId
      : s.version === sent.version + 1;
    if (landed && s.version === sent.version + 1) return s;
    if (s.version === sent.version)
      throw new Error(
        `${NETWORK_MESSAGE} El cambio no se ${publish ? "publicó" : "guardó"}.`,
      );
    if (s.version === sent.version + 1)
      throw new Error(
        `${NETWORK_MESSAGE} La reunión se guardó, pero no se publicó. Recargá la página y volvé a publicar.`,
      );
    throw new Error(
      "Otra persona modificó la reunión. Recargá antes de volver a guardar.",
    );
  }
  if (!answer.ok) throw new Error(answer.message);
  return answer.snapshot;
}
