"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { saveAccessInput } from "@/lib/area-roles";

/** Admin «ficha»: approves, links the directory person and sets area/special roles atomically. */
export async function saveMemberAccess(form: FormData) {
  const areas: Record<string, string> = {};
  for (const [key, value] of form.entries())
    if (key.startsWith("area:")) areas[key.slice(5)] = String(value);
  const parsed = saveAccessInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
    personId: form.get("personId"),
    special: form.get("special"),
    pastor: form.get("pastor"),
    areas,
  });
  if (!parsed.success) {
    // Keep the Admin on the ficha when the account is known.
    const user = z.uuid().safeParse(form.get("userId"));
    redirect(
      user.success
        ? `/administracion/personas/${user.data}?error=datos`
        : "/administracion/personas?error=datos",
    );
  }
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const { error } = await c.rpc("save_member_access", {
    p_org: p.orgId,
    p_user: p.userId,
    p_person: p.personId,
    p_special: p.special,
    p_areas: p.areas,
    p_pastor: p.pastor,
  });
  if (error)
    redirect(
      `/administracion/personas/${p.userId}?error=${error.message.includes("Too many responsibles") ? "limite" : "ficha"}`,
    );
  redirect(`/administracion/personas/${p.userId}?ok=ficha`);
}

/** Admin «Eliminar cuenta»: desactivación definitiva; exige la confirmación explícita. */
export async function deleteMemberAccount(form: FormData) {
  const parsed = z
    .object({
      orgId: z.uuid(),
      userId: z.uuid(),
      confirm: z.literal("on"),
    })
    .safeParse({
      orgId: form.get("orgId"),
      userId: form.get("userId"),
      confirm: form.get("confirm"),
    });
  if (!parsed.success) {
    const user = z.uuid().safeParse(form.get("userId"));
    redirect(
      user.success
        ? `/administracion/personas/${user.data}?error=eliminar-confirmar`
        : "/administracion/personas?error=datos",
    );
  }
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const { error } = await c.rpc("delete_member_account", {
    p_org: p.orgId,
    p_user: p.userId,
    p_confirm: true,
  });
  if (error) redirect(`/administracion/personas/${p.userId}?error=eliminar`);
  redirect("/administracion/personas?ok=eliminada");
}
