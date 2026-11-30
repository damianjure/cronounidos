"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

const input = z.object({
  orgId: z.uuid(),
  address: z.string().trim().max(200),
});

/** Ajustes de la iglesia: la dirección que usa «Cómo llegar» en la agenda. */
export async function saveChurchAddress(form: FormData) {
  const parsed = input.safeParse({
    orgId: form.get("orgId"),
    address: form.get("address") ?? "",
  });
  if (!parsed.success) redirect("/administracion/iglesia?error=datos");
  const client = await requireAdmin(parsed.data.orgId);
  const { error } = await client.rpc("set_church_address", {
    p_org: parsed.data.orgId,
    p_address: parsed.data.address,
  });
  if (error) redirect("/administracion/iglesia?error=guardar");
  revalidatePath("/");
  redirect("/administracion/iglesia?ok=guardado");
}
