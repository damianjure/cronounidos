import { z } from "zod";
import { logEvent } from "@/lib/log";

// Pilot diagnostics (28/10/2026): every event the client or a server action
// reports is also stored for the Admin backlog. Same privacy rules as the log
// line: no user id, no free text, a coarse device class instead of the agent.
export const diagnosticEvents = [
  "client_error",
  "realtime_fallback",
  "realtime_recovered",
  "live_advance",
  "live_update",
  "live_reconnect",
  "live_resume",
  "clock_drift",
  "live_action_error",
  "offline_copy_opened",
] as const;
export type DiagnosticEventName = (typeof diagnosticEvents)[number];
// Identifiers only (error names, digests, areas): no spaces, so no sentence or
// personal data can be smuggled into the stored backlog.
const token = (max: number) =>
  z
    .string()
    .max(max)
    .regex(/^[\w.:-]*$/);
export const diagnosticEvent = z.strictObject({
  event: z.enum(diagnosticEvents),
  area: token(40).optional(),
  name: token(60).optional(),
  digest: token(60).optional(),
  meetingId: z.uuid().optional(),
  // Up to 7 days so the age of an old offline copy still fits.
  valueMs: z.number().int().min(-86_400_000).max(604_800_000).optional(),
});
export type DiagnosticEvent = z.infer<typeof diagnosticEvent>;
export type Device = "android" | "ios" | "desktop" | "other";

export function deviceClass(userAgent: string | null): Device {
  if (!userAgent) return "other";
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent)) return "ios";
  if (/windows nt|macintosh|x11|linux|cros/i.test(userAgent)) return "desktop";
  return "other";
}

type Rpc = {
  rpc: (
    fn: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ error: { code?: string } | null }>;
};

// Never throws: storing diagnostics must not break the request it observes.
export async function recordDiagnostic(
  access: { orgId: string; client: Rpc },
  event: DiagnosticEvent,
  userAgent: string | null,
) {
  try {
    const { error } = await access.client.rpc("record_diagnostic_event", {
      p_org: access.orgId,
      p_event: event.event,
      p_area: event.area ?? null,
      p_name: event.name ?? null,
      p_digest: event.digest ?? null,
      p_meeting: event.meetingId ?? null,
      p_value_ms: event.valueMs ?? null,
      p_device: deviceClass(userAgent),
    });
    if (error)
      logEvent("warn", "diagnostic_store_failed", { code: error.code });
  } catch {
    logEvent("warn", "diagnostic_store_failed", { code: "network" });
  }
}
