"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDbError } from "@/lib/db-errors";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { NO_ACCESS_CHOSEN, saveAccessInput } from "@/lib/area-roles";
import { fichaPath, withFlag } from "@/lib/personas-tabs";

const expectedMap = z.record(z.uuid(), z.string());
function expectedRoles(raw: FormDataEntryValue | null) {
  if (typeof raw !== "string" || raw === "") return null;
  try {
    const parsed = expectedMap.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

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
        ? withFlag(fichaPath(null, user.data), "error=datos")
        : "/personas?view=por-aprobar&error=datos",
    );
  }
  const p = parsed.data;
  if (
    form.get("approving") === "1" &&
    p.areas.length === 0 &&
    !p.special &&
    !p.pastor
  )
    return { message: NO_ACCESS_CHOSEN };
  const c = await requireAdmin(p.orgId);
  // ADM-2: the form says which roles it was built from; if they changed since,
  // the save is refused instead of silently deleting the newer role.
  const expected = expectedRoles(form.get("expected"));
  const args = {
    p_org: p.orgId,
    p_user: p.userId,
    p_person: p.personId,
    p_special: p.special,
    p_areas: p.areas,
    p_pastor: p.pastor,
  };
  // The special role the form was built from ("" = none). A page rendered by an
  // older version does not send it, and keeps the area-role check only.
  const seenSpecial = form.get("expectedSpecial");
  const { error } = !expected
    ? await c.rpc("save_member_access", args)
    : typeof seenSpecial === "string"
      ? await c.rpc("save_member_access_guarded", {
          ...args,
          p_expected: expected,
          p_expected_special: seenSpecial || null,
        })
      : await c.rpc("save_member_access_checked", {
          ...args,
          p_expected: expected,
        });
  const ficha = fichaPath(p.personId ?? null, p.userId);
  if (error)
    redirect(
      withFlag(
        ficha,
        `error=${
          isDbError(error, "tooManyResponsibles")
            ? "limite"
            : isDbError(error, "rolesChanged")
              ? "cambio"
              : "ficha"
        }`,
      ),
    );
  revalidatePath("/personas");
  redirect(withFlag(ficha, "ok=ficha"));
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
        ? withFlag(fichaPath(null, user.data), "error=eliminar-confirmar")
        : "/personas?view=por-aprobar&error=datos",
    );
  }
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const { error } = await c.rpc("delete_member_account", {
    p_org: p.orgId,
    p_user: p.userId,
    p_confirm: true,
  });
  if (error) redirect(withFlag(fichaPath(null, p.userId), "error=eliminar"));
  revalidatePath("/personas");
  redirect("/personas?ok=eliminada");
}
