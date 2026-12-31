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

/**
 * Whether this save would let an account in with no active team: one that
 * waits, or a suspended one coming back. The status and the teams come from
 * the database, not from the page: it may be old. Null when unreadable.
 */
async function approvesWithNothing(
  c: Awaited<ReturnType<typeof requireAdmin>>,
  orgId: string,
  userId: string,
  areas: { team: string }[],
  readmit: boolean,
) {
  const [account, active] = await Promise.all([
    c
      .from("memberships")
      .select("status")
      .eq("org_id", orgId)
      .eq("user_id", userId)
      .maybeSingle(),
    c
      .from("teams")
      .select("id")
      .eq("org_id", orgId)
      .eq("active", true)
      .in(
        "id",
        areas.map((a) => a.team),
      ),
  ]);
  if (account.error || active.error) return null;
  const entering =
    account.data?.status === "pending" ||
    (readmit && account.data?.status === "suspended");
  return entering && active.data.length === 0;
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
  const c = await requireAdmin(p.orgId);
  const ficha = fichaPath(p.personId ?? null, p.userId);
  // Asked for by its own form only: a page opened before a suspension saves
  // roles, and that must not let the person back in.
  const readmit = form.get("readmit") === "1";
  if (!p.special && !p.pastor) {
    const nothing = await approvesWithNothing(
      c,
      p.orgId,
      p.userId,
      p.areas,
      readmit,
    );
    if (nothing === null) redirect(withFlag(ficha, "error=ficha"));
    if (nothing) return { message: NO_ACCESS_CHOSEN };
  }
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
  const { error } = readmit
    ? await c.rpc("readmit_member_access", {
        ...args,
        p_expected: expected ?? {},
        p_expected_special: seenSpecial || null,
      })
    : !expected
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
