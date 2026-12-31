import { z } from "zod";
import { loadActivityExtras } from "@/lib/agenda/activity-desk-load";
import { accessContext } from "@/lib/auth";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** Answers and song keys beside an activity, on a computer. Read-only. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const extras = z.uuid().safeParse(id).success
    ? await loadActivityExtras(access, id)
    : null;
  return extras
    ? Response.json(extras, { headers })
    : Response.json({ error: "not_found" }, { status: 404, headers });
}
