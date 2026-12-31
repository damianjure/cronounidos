import { z } from "zod";
import { accessContext } from "@/lib/auth";
import { loadDeskMaterials } from "@/lib/materials-desk-load";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "no-store" };

/** The meeting chosen in «Materiales», only asked for on a computer. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const access = await accessContext();
  if (access.state !== "approved")
    return Response.json({ error: "unauthorized" }, { status: 401, headers });
  const { id } = await params;
  if (!z.uuid().safeParse(id).success)
    return Response.json({ error: "invalid" }, { status: 400, headers });
  const materials = await loadDeskMaterials(access, id);
  return materials
    ? Response.json(materials, { headers })
    : Response.json({ error: "not_found" }, { status: 404, headers });
}
