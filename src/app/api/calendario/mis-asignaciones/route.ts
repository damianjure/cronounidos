import { accessContext } from "@/lib/auth";
import { appBasePath } from "@/lib/app-path";
import { buildIcs, calendarAssignment } from "@/lib/calendar/ics";
import { z } from "zod";
export const dynamic = "force-dynamic";
// The caller's own upcoming assignments as an .ics download. Private data:
// never cached and only for an approved session.
export async function GET(request: Request) {
  const access = await accessContext();
  if (access.state !== "approved")
    return new Response("Iniciá sesión para descargar tus asignaciones.", {
      status: 401,
      headers: { "cache-control": "private, no-store" },
    });
  const { data, error } = await access.client.rpc("my_assignment_calendar");
  const rows = z.array(calendarAssignment).safeParse(data);
  if (error || !rows.success)
    return new Response("No se pudo generar el calendario.", {
      status: 500,
      headers: { "cache-control": "private, no-store" },
    });
  const origin = `${new URL(request.url).origin}${appBasePath()}`;
  return new Response(buildIcs(rows.data, { origin }), {
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "content-disposition":
        'attachment; filename="crono-mis-asignaciones.ics"',
      "cache-control": "private, no-store",
    },
  });
}
