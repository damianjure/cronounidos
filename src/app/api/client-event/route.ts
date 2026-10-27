import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { logEvent } from "@/lib/log";
export const dynamic = "force-dynamic";
const body = z.strictObject({
  event: z.enum(["client_error", "realtime_fallback", "realtime_recovered"]),
  area: z.string().max(40).optional(),
  name: z.string().max(60).optional(),
  digest: z.string().max(60).optional(),
});
const headers = { "Cache-Control": "private, no-store" };
// Client diagnostics for the pilot. Approved sessions only; no user id, path
// query or message is accepted, so nothing personal reaches the logs.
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
  const parsed = body.safeParse(
    json && typeof json === "object" && !Array.isArray(json)
      ? Object.fromEntries(
          Object.entries(json).filter(([key]) =>
            ["event", "area", "name", "digest"].includes(key),
          ),
        )
      : json,
  );
  if (!parsed.success) return new Response(null, { status: 400, headers });
  const { event, ...fields } = parsed.data;
  logEvent(event === "client_error" ? "error" : "warn", event, fields);
  return new Response(null, { status: 204, headers });
}
