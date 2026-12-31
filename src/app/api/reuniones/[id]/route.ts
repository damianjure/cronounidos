import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { loadDeskMeeting } from "@/lib/meeting-desk-load";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** The chosen meeting of «Reuniones» on a computer. Read-only and per user. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const meeting = z.uuid().safeParse(id).success
    ? await loadDeskMeeting(access, id)
    : null;
  return meeting
    ? Response.json(meeting, { headers })
    : Response.json({ error: "not_found" }, { status: 404, headers });
}
