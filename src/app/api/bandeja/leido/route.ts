import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { markNoticeRead } from "@/components/requests/mark-notices-read";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };
const body = z.object({ id: z.uuid() });

/**
 * Marks the one notice a person opened in «Leer» as read. A POST, so a prefetch
 * or a render never writes; a failure to write answers 204 all the same, since
 * the person already went where the notice leads.
 */
export async function POST(request: Request) {
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "invalid" }, { status: 400, headers });
  await markNoticeRead(access.client, parsed.data.id, access.user.id);
  return new Response(null, { status: 204, headers });
}
