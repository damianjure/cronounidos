import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { loadPersonPanel } from "@/lib/people-desk-load";
import { argentinaDate } from "@/lib/schedule-list";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** The chosen person of «Personas» on a computer. Read-only and per user. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  try {
    const panel = z.uuid().safeParse(id).success
      ? await loadPersonPanel(access, id, argentinaDate())
      : null;
    return panel
      ? Response.json(panel, { headers })
      : Response.json({ error: "not_found" }, { status: 404, headers });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers });
  }
}
