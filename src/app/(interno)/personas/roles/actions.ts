"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireApprovedAccess } from "@/lib/action-guards";
import { newRoles } from "@/lib/role-suggestions";

const wanted = z
  .array(z.object({ teamId: z.uuid(), name: z.string().trim().max(100) }))
  .max(100);

/** One insert: all roles or none. The `roles` policy decides which teams. */
export async function createRoles(form: FormData) {
  const chosen = form.getAll("role").map((value) => {
    const [teamId, ...name] = String(value).split(":");
    return { teamId, name: name.join(":") };
  });
  const other = String(form.get("other") || "").trim();
  if (other)
    chosen.push({ teamId: String(form.get("otherTeam")), name: other });
  const parsed = wanted.safeParse(chosen);
  if (!parsed.success)
    return { message: "Revisá los nombres de las funciones." };
  const a = await requireApprovedAccess();
  if (!a) return { message: "Tu sesión venció. Ingresá de nuevo." };
  const existing = await a.client
    .from("roles")
    .select("team_id,name")
    .eq("org_id", a.orgId);
  if (existing.error)
    return {
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    };
  const rows = newRoles(parsed.data, existing.data ?? []);
  if (!rows.length)
    return { message: "Elegí o escribí una función que falte." };
  const { error } = await a.client.from("roles").insert(
    rows.map((r) => ({
      org_id: a.orgId,
      team_id: r.teamId,
      name: r.name,
      active: true,
    })),
  );
  if (error)
    return {
      message:
        "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
    };
  revalidatePath("/personas");
  revalidatePath("/inicio");
  redirect("/personas/roles?ok=1");
}
