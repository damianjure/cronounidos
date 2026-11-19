export const dynamic = "force-dynamic";
// Heartbeat: answers "is this server reachable?" and nothing else. No body,
// no data, nothing per user: it stays cheap and public.
export function GET() {
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
