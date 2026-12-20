import { accessContext } from "@/lib/auth";
import { bandejaList } from "@/lib/bandeja";
import { loadUnreadCount } from "@/lib/bandeja-lectura";
import { loadBandeja } from "@/lib/bandeja-load";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/**
 * The number on «Bandeja» in the bar: what waits for an answer and what is
 * unread. Read-only and per user, from the same readers as the screen, so the
 * number and the list cannot disagree. A read that fails answers `null`, never
 * a zero; and a part of «Responder» that fails makes `pending` unknown.
 */
export async function GET() {
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const [load, unread] = await Promise.all([
    loadBandeja({
      client: access.client,
      orgId: access.orgId,
      userId: access.user.id,
    }).catch(() => null),
    loadUnreadCount(access.client, access.orgId, access.user.id).catch(
      () => null,
    ),
  ]);
  return Response.json(
    {
      pending:
        load && load.failed.length === 0 ? bandejaList(load).length : null,
      unread,
    },
    { headers },
  );
}
