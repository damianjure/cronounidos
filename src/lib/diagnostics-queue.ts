import {
  diagnosticEvent,
  type DiagnosticEvent,
  type DiagnosticEventName,
} from "@/lib/diagnostics";

// Events recorded while the network is down (public/offline-reader.js writes
// them) wait here and are sent on the next online load. Keep the key in sync.
export const DIAGNOSTICS_QUEUE_KEY = "crono-diagnostics-queue";
type Storage = Pick<globalThis.Storage, "getItem" | "removeItem">;
type Send = (
  event: DiagnosticEventName,
  fields: Omit<DiagnosticEvent, "event">,
) => void;

export function flushQueuedDiagnostics(storage: Storage, send: Send) {
  let queued: unknown;
  try {
    const raw = storage.getItem(DIAGNOSTICS_QUEUE_KEY);
    if (!raw) return;
    storage.removeItem(DIAGNOSTICS_QUEUE_KEY);
    queued = JSON.parse(raw);
  } catch {
    return;
  }
  if (!Array.isArray(queued)) return;
  for (const item of queued) {
    const parsed = diagnosticEvent.safeParse(item);
    if (!parsed.success) continue;
    const { event, ...fields } = parsed.data;
    send(event, fields);
  }
}
