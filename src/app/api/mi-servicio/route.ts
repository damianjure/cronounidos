import { accessContext } from "@/lib/auth";
import { loadServiceDesk } from "@/lib/service-desk-load";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** «Mi servicio» in one view; only asked for on a computer. */
export async function GET() {
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  return Response.json(await loadServiceDesk(access), { headers });
}
