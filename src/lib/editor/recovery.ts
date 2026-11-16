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

// Stable text of what a person edits (everything but version and revision ids;
// block row ids only exist once stored), with keys sorted so object order cannot matter.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object")
    return `{${Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
      .join(",")}}`;
  return JSON.stringify(value);
}
export const editedContent = (s: EditorSnapshot) =>
  canonical({
    metadata: s.metadata,
    blocks: s.blocks.map((block) => ({ ...block, id: undefined })),
  });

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
    // EDIT-8: version + 1 alone is not proof it was mine: someone else may have
    // saved first, so the stored content must be what this person sent.
    const mine = editedContent(s) === editedContent(sent);
    if (landed && s.version === sent.version + 1 && mine) return s;
    if (s.version === sent.version)
      throw new Error(
        `${NETWORK_MESSAGE} El cambio no se ${publish ? "publicó" : "guardó"}.`,
      );
    if (s.version === sent.version + 1 && mine)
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

// Cancelling a meeting is versioned: a cancel whose answer never arrived may
// still have been written. Before reporting anything, read what is stored.
export type CancelOutcome =
  | { kind: "cancelled"; message: string }
  | { kind: "failed"; message: string; retry: boolean };
type CancelSend = { ok: true } | { ok: false; message: string };
type MeetingStateRead =
  | { ok: true; state: { status: string; version: number } }
  | { ok: false; message: string };

export async function cancelWithRecovery({
  send,
  read,
  sentVersion,
}: {
  send: () => Promise<CancelSend>;
  read: () => Promise<MeetingStateRead>;
  sentVersion: number;
}): Promise<CancelOutcome> {
  let answer: CancelSend;
  try {
    answer = await send();
  } catch (error) {
    if (!isNetworkError(error))
      return {
        kind: "failed",
        retry: true,
        message: "No se pudo cancelar la reunión. Intentá nuevamente.",
      };
    let stored: MeetingStateRead;
    try {
      stored = await read();
    } catch {
      stored = { ok: false, message: NETWORK_MESSAGE };
    }
    if (!stored.ok)
      return {
        kind: "failed",
        retry: false,
        message: `${NETWORK_MESSAGE} No pudimos confirmar si se canceló: recargá la página para ver el estado real antes de repetirlo.`,
      };
    if (stored.state.status === "cancelled")
      return {
        kind: "cancelled",
        message:
          "La reunión ya quedó cancelada: se perdió la respuesta, pero el cambio se guardó. No hace falta repetirlo.",
      };
    if (stored.state.version === sentVersion)
      return {
        kind: "failed",
        retry: true,
        message: `${NETWORK_MESSAGE} La reunión no se canceló.`,
      };
    return {
      kind: "failed",
      retry: false,
      message:
        "Otra persona modificó la reunión. Recargá antes de volver a intentar cancelarla.",
    };
  }
  if (!answer.ok)
    return { kind: "failed", retry: true, message: answer.message };
  return { kind: "cancelled", message: "Reunión cancelada." };
}
