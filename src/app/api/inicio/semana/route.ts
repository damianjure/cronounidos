import { accessContext } from "@/lib/auth";
import { loadHomeWeek } from "@/lib/home-week";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** The week of Inicio, only asked for on a computer. Read-only and per user. */
export async function GET() {
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const week = await loadHomeWeek(access);
  return week
    ? Response.json(week, { headers })
    : Response.json({ error: "unavailable" }, { status: 503, headers });
}
