"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";

// E17 T3: la regla vive en `respond_team_responsible`; acá solo se valida la
// forma y se vuelve a Inicio con el resultado.
const form = z.object({ proposal: z.uuid(), accept: z.enum(["si", "no"]) });
export async function respondResponsible(data: FormData) {
  const p = form.safeParse({
    proposal: data.get("proposal"),
    accept: data.get("accept"),
  });
  if (!p.success) return redirect("/inicio");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("respond_team_responsible", {
    p_proposal: p.data.proposal,
    p_accept: p.data.accept === "si",
  });
  revalidatePath("/inicio");
  const out = error
    ? error.message.includes("Too many responsibles")
      ? "limite"
      : "error"
    : p.data.accept === "si"
      ? "aceptada"
      : "rechazada";
  return redirect(`/inicio?responsable=${out}`);
}
