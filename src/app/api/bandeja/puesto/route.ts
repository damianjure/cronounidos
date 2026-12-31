import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { loadGapDesk } from "@/lib/bandeja-desk-load";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const ids = z.object({ meeting: z.uuid(), team: z.uuid() });

/** Who can replace whoever said no; only asked for on a computer. */
export async function GET(request: Request) {
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const query = ids.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (!query.success)
    return Response.json({ error: "invalid" }, { status: 400, headers });
  const gap = await loadGapDesk(access, query.data.meeting, query.data.team);
  return gap
    ? Response.json(gap, { headers })
    : Response.json({ error: "hidden" }, { status: 404, headers });
}
