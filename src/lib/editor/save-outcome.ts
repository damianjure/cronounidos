import type { EditorSnapshot } from "./model";

// Answered by the server when it wrote but its reply cannot be read.
export const UNREADABLE_SAVE_ANSWER =
  "No se pudo leer la respuesta del guardado. Recargá para ver el estado actual.";

type Result =
  { ok: true; snapshot: EditorSnapshot } | { ok: false; message: string };

// Watches the calls of one save to tell «it was not saved» apart from «we
// could not tell»: only the second one may still have been written.
export function trackSaveOutcome({
  sent,
  send,
  read,
}: {
  sent: EditorSnapshot;
  send: () => Promise<Result>;
  read: () => Promise<Result>;
}) {
  let unknown = false;
  return {
    send: async () => {
      try {
        const answer = await send();
        unknown = !answer.ok && answer.message === UNREADABLE_SAVE_ANSWER;
        return answer;
      } catch (error) {
        unknown = true;
        throw error;
      }
    },
    read: async () => {
      const stored = await read();
      unknown = !stored.ok || stored.snapshot.version !== sent.version;
      return stored;
    },
    unconfirmed: () => unknown,
  };
}
