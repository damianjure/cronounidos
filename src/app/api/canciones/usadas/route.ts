import { z } from "zod";
import { accessContext } from "@/lib/auth";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
// One page of the library.
const idList = z.array(z.uuid()).max(50);
const rows = z.array(
  z.object({ song_id: z.string(), last_played: z.string() }),
);

/** When each listed song was last used, only asked for on a computer. */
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
  if (!ids.data.length) return Response.json({}, { headers });
  const { data, error } = await access.client.rpc("song_last_played", {
    p_org: access.orgId,
    p_ids: ids.data,
  });
  const read = rows.safeParse(data);
  if (error || !read.success)
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  return Response.json(
    Object.fromEntries(read.data.map((r) => [r.song_id, r.last_played])),
    { headers },
  );
}
