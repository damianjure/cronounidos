"use server";
import { revalidatePath } from "next/cache";
import { isDbError } from "@/lib/db-errors";
import { redirect } from "next/navigation";
import { z } from "zod";
import { answerBack } from "@/lib/answer-back";
import { requireAccess } from "@/lib/auth";

// E17 T3: la regla vive en `respond_team_responsible`; acá solo se valida la
// forma y se vuelve con el resultado a la pantalla desde la que se respondió.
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
  revalidatePath("/respuestas");
  let out = error
    ? isDbError(error, "tooManyResponsibles")
      ? "limite"
      : "error"
    : p.data.accept === "si"
      ? "aceptada"
      : "rechazada";
  // The function cancels without an error when whoever proposed can no longer
  // name a Responsable: only the stored status says that the role was given.
  if (out === "aceptada") {
    const read = await access.client
      .from("team_responsible_proposals")
      .select("status")
      .eq("id", p.data.proposal)
      .maybeSingle();
    if (read.data?.status !== "accepted")
      out = read.data ? "sin-efecto" : "sin-confirmar";
  }
  return redirect(`${answerBack(data)}responsable=${out}`);
}
