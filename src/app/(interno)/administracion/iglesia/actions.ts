"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { settle } from "@/lib/action-guards";
import { requireAdmin } from "@/lib/auth";
import { screenToken } from "@/lib/external-screen/model";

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

// The key ProDeck reads with (see /api/pantalla/reunion). The database keeps
// only its hash, so it travels once, in this answer. Who may do it is decided
// by the two functions: only an Admin of that church.
export type ProDeckKeyResult = { ok: boolean; message: string; key?: string };
const failed = { data: null, error: { message: "" } };

export async function regenerateProDeckKey(
  org: string,
): Promise<ProDeckKeyResult> {
  const client = await requireAdmin(z.uuid().parse(org));
  const { data, error } = await settle(
    client.rpc("regenerate_screen_key", { p_org: org }),
    failed,
  );
  const token = screenToken.safeParse(
    (data as { token?: unknown } | null)?.token,
  );
  if (error || !token.success)
    return { ok: false, message: "No se pudo crear la clave. Reintentá." };
  revalidatePath("/administracion/iglesia");
  return {
    ok: true,
    message: "Copiala ahora: no se vuelve a mostrar.",
    key: token.data,
  };
}

export async function revokeProDeckKey(org: string): Promise<ProDeckKeyResult> {
  const client = await requireAdmin(z.uuid().parse(org));
  const { error } = await settle(
    client.rpc("revoke_screen_key", { p_org: org }),
    failed,
  );
  if (error)
    return { ok: false, message: "No se pudo anular la clave. Reintentá." };
  revalidatePath("/administracion/iglesia");
  return { ok: true, message: "Clave anulada." };
}
