"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { answerBack } from "@/lib/answer-back";
import { requireAccess } from "@/lib/auth";

// E16: toda regla vive en `respond_invitation_offer`; acá solo se valida la
// forma y se vuelve con el resultado a la pantalla desde la que se respondió.
const form = z.object({
  offer: z.uuid(),
  accept: z.enum(["si", "no"]),
});
export async function respondOffer(data: FormData) {
  const p = form.safeParse({
    offer: data.get("offer"),
    accept: data.get("accept"),
  });
  if (!p.success) return redirect("/inicio");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { data: result, error } = await access.client.rpc(
    "respond_invitation_offer",
    { p_offer: p.data.offer, p_accept: p.data.accept === "si" },
  );
  revalidatePath("/inicio");
  revalidatePath("/respuestas");
  const r = result as { ok?: boolean; reason?: string } | null;
  const out = error
    ? "error"
    : r?.ok
      ? p.data.accept === "si"
        ? "aceptada"
        : "rechazada"
      : (r?.reason ?? "error");
  return redirect(`${answerBack(data)}oferta=${encodeURIComponent(out)}`);
}
