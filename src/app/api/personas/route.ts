import { accessContext } from "@/lib/auth";
import { loadPeopleList } from "@/lib/people-desk-load";
import { argentinaDate } from "@/lib/schedule-list";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** «Última vez» and team counts of «Personas» on a computer. Read-only and per user. */
export async function GET() {
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  try {
    const list = await loadPeopleList(access, argentinaDate());
    return Response.json(list, { headers });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
}
