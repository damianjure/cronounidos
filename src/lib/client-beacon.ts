import { appPath } from "@/lib/app-path";
type ClientEvent = "client_error" | "realtime_fallback" | "realtime_recovered";
const THROTTLE_MS = 60_000;
const lastSent = new Map<string, number>();
export function resetClientEventThrottle() {
  lastSent.clear();
}
// Fire-and-forget diagnostics; failures are swallowed so telemetry can never
// break the screen it observes. Throttled per event+area to keep volume low.
export function sendClientEvent(
  event: ClientEvent,
  fields: { area?: string; name?: string; digest?: string } = {},
) {
  try {
    const key = `${event}:${fields.area ?? ""}`;
    const now = Date.now();
    if (now - (lastSent.get(key) ?? 0) < THROTTLE_MS) return;
    lastSent.set(key, now);
    const payload = JSON.stringify({ event, ...fields });
    navigator.sendBeacon?.(
      appPath("/api/client-event"),
      new Blob([payload], { type: "application/json" }),
    );
  } catch {
    /* telemetry must never throw */
  }
}
