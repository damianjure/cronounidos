import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { loadTeamDesk } from "@/lib/team-desk-load";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** «Quién puede» of «Equipo» on a computer. Read-only and per user. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ team: string }> },
) {
  const { team } = await params;
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const after = z.iso
    .date()
    .safeParse(new URL(request.url).searchParams.get("desde"));
  const read =
    z.uuid().safeParse(team).success && after.success
      ? await loadTeamDesk(access, team, after.data)
      : null;
  if (!z.uuid().safeParse(team).success || !after.success)
    return Response.json({ error: "not_found" }, { status: 404, headers });
  // Not theirs to ask is an answer, not a failure: nothing is drawn for it.
  return Response.json(read ?? { who: null, remind: null }, { headers });
}
