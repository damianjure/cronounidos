import { accessContext } from "@/lib/auth";
import { diagnosticEvent, recordDiagnostic } from "@/lib/diagnostics";
import { logEvent } from "@/lib/log";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const fields = ["event", "area", "name", "digest", "meetingId", "valueMs"];
// Client diagnostics for the pilot. Approved sessions only; no user id, path
// query or message is accepted, so nothing personal reaches the logs or the
// stored backlog (private.diagnostic_events, read only by Admin).
export async function POST(request: Request) {
  const access = await accessContext();
  if (access.state !== "approved")
    return new Response(null, { status: 401, headers });
  const text = await request.text();
  if (text.length > 1024) return new Response(null, { status: 400, headers });
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return new Response(null, { status: 400, headers });
  }
  const parsed = diagnosticEvent.safeParse(
    json && typeof json === "object" && !Array.isArray(json)
      ? Object.fromEntries(
          Object.entries(json).filter(([key]) => fields.includes(key)),
        )
      : json,
  );
  if (!parsed.success) return new Response(null, { status: 400, headers });
  const { event, ...rest } = parsed.data;
  logEvent(event === "client_error" ? "error" : "warn", event, rest);
  await recordDiagnostic(
    access,
    parsed.data,
    request.headers.get("user-agent"),
  );
  return new Response(null, { status: 204, headers });
}
