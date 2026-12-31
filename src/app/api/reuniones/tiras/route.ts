import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { loadStrips } from "@/lib/meeting-desk-load";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
// One page of the list.
const idList = z.array(z.uuid()).max(25);

/** The programme strips of the listed meetings, only asked for on a computer. */
export async function GET(request: Request) {
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const ids = idList.safeParse(
    (new URL(request.url).searchParams.get("ids") ?? "")
      .split(",")
      .filter(Boolean),
  );
  if (!ids.success)
    return Response.json({ error: "invalid" }, { status: 400, headers });
  return Response.json(await loadStrips(access, ids.data), { headers });
}
