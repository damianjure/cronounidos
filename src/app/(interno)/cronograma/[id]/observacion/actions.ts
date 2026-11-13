"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";

// «Enviar una observación»: un solo sentido, a Programa y Administración. No
// modifica el borrador y no se mezcla con el feedback privado ni con mensajes.
const input = z.object({
  meetingId: z.uuid(),
  body: z.string().trim().min(1).max(500),
  block: z.string().trim().max(100).optional(),
});
export async function sendObservation(form: FormData) {
  const parsed = input.safeParse({
    meetingId: form.get("meetingId"),
    body: form.get("body") ?? "",
    block: String(form.get("block") ?? "") || undefined,
  });
  const id = z.uuid().safeParse(form.get("meetingId"));
  if (!parsed.success)
    return id.success
      ? redirect(`/cronograma/${id.data}/observacion?error=datos`)
      : redirect("/cronograma?error=datos");
  const access = await requireAccess();
  if (access.state !== "approved") return redirect("/ingresar");
  const { error } = await access.client.rpc("send_meeting_observation", {
    p_meeting: parsed.data.meetingId,
    p_block_key: parsed.data.block ?? null,
    p_body: parsed.data.body,
  });
  const base = `/cronograma/${parsed.data.meetingId}/observacion`;
  if (error) {
    const code = error.message.includes("Use the editor")
      ? "editor"
      : error.message.includes("Meeting closed")
        ? "cerrada"
        : error.message.includes("Forbidden")
          ? "permiso"
          : "guardar";
    return redirect(`${base}?error=${code}`);
  }
  revalidatePath(base);
  return redirect(`${base}?ok=1`);
}
