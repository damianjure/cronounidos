import { adminClient } from "@/lib/supabase/admin";
import { appBasePath } from "@/lib/app-path";
import { buildChurchIcs, buildIcs } from "@/lib/calendar/ics";
import { calendarFeed, feedToken } from "@/lib/calendar/feed";
export const dynamic = "force-dynamic";
// Subscription feed: the phone's calendar fetches this URL on its own, so there
// is no session at all. The token is the credential; it is looked up by hash by
// the database function and never echoed in the response or logged here.
const noStore = { "cache-control": "no-store" };
const missing = () =>
  new Response("No existe.", {
    status: 404,
    headers: { ...noStore, "content-type": "text/plain; charset=utf-8" },
  });
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  if (!feedToken.safeParse(token).success) return missing();
  let service: ReturnType<typeof adminClient>;
  try {
    service = adminClient();
  } catch {
    return new Response("El calendario no está disponible.", {
      status: 503,
      headers: { ...noStore, "content-type": "text/plain; charset=utf-8" },
    });
  }
  const { data, error } = await service.rpc("calendar_feed", {
    p_token: token,
  });
  const feed = calendarFeed.safeParse(data);
  if (error || !feed.success)
    return new Response("No se pudo generar el calendario.", {
      status: 500,
      headers: { ...noStore, "content-type": "text/plain; charset=utf-8" },
    });
  if (!feed.data.found) return missing();
  const origin = `${new URL(request.url).origin}${appBasePath()}`;
  const body =
    feed.data.kind === "personal"
      ? buildIcs(feed.data.events, { origin })
      : buildChurchIcs(feed.data.events, { origin, org: feed.data.org });
  return new Response(body, {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      ...noStore,
      "x-robots-tag": "noindex",
    },
  });
}
