"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { isConfirmed } from "@/lib/confirmed";
import { safeReturn, withFlag } from "@/lib/personas-tabs";
import { isOrgAdminGrant, remainingAdmins } from "@/lib/last-admin";
import {
  approveMemberInput,
  grantInput,
  memberInput,
  revokeInput,
} from "@/lib/auth-validation";
// Where an account action lands: the ficha or «Por aprobar» it came from (a
// fixed shape, see safeReturn), otherwise directly to «Por aprobar».
function back(form: FormData, flag: string): never {
  if (flag.startsWith("ok=")) revalidatePath("/personas");
  redirect(
    withFlag(safeReturn(form.get("ret"), "/personas?view=por-aprobar"), flag),
  );
}
export async function approveMember(form: FormData) {
  const parsed = approveMemberInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
    role: form.get("role"),
    teamId: form.get("teamId"),
  });
  if (!parsed.success) back(form, "error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  // One tap brings back what the account had. With nothing to bring back, its
  // ficha asks for a team: a page opened before that must not skip it.
  const [areas, special, pastor] = await Promise.all([
    c
      .from("area_roles")
      .select("team_id,teams!inner(active)")
      .eq("org_id", p.orgId)
      .eq("user_id", p.userId)
      .eq("teams.active", true)
      .limit(1),
    c
      .from("special_roles")
      .select("role")
      .eq("org_id", p.orgId)
      .eq("user_id", p.userId)
      .limit(1),
    c
      .from("pastor_access")
      .select("user_id")
      .eq("org_id", p.orgId)
      .eq("user_id", p.userId)
      .limit(1),
  ]);
  if (areas.error || special.error || pastor.error)
    back(form, "error=aprobacion");
  if (![areas, special, pastor].some((read) => read.data?.length))
    back(form, "error=sin-equipo");
  const { error } = await c.rpc("approve_member", {
    p_org: p.orgId,
    p_user: p.userId,
    p_role: p.role,
    p_team: p.teamId,
  });
  if (error) back(form, "error=aprobacion");
  back(form, "ok=aprobado");
}
export async function suspendMember(form: FormData) {
  const parsed = memberInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
  });
  if (!parsed.success) back(form, "error=datos");
  // Suspending blocks the person's access: it needs the dialog's yes.
  if (!isConfirmed(form)) back(form, "error=confirmar");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const { error } = await c.rpc("set_member_status", {
    p_org: p.orgId,
    p_user: p.userId,
    p_status: "suspended",
  });
  if (error) back(form, "error=suspension");
  back(form, "ok=suspendido");
}
// «Dejarla como está»: answers the request to review an account. It changes no
// access, so it needs no confirmation: the person may ask again.
export async function dismissAccountReview(form: FormData) {
  const parsed = memberInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
  });
  if (!parsed.success) back(form, "error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const { error } = await c.rpc("dismiss_account_review", {
    p_org: p.orgId,
    p_user: p.userId,
  });
  if (error) back(form, "error=revision");
  revalidatePath("/bandeja");
  redirect("/bandeja?ok=cuenta-igual");
}
export async function grantPermission(form: FormData) {
  const parsed = grantInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
    teamId: form.get("teamId"),
    permission: form.get("permission"),
  });
  if (!parsed.success) back(form, "error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const {
    data: { user },
  } = await c.auth.getUser();
  if (!user) throw new Error("Sesión vencida");
  const { error } = await c.from("permission_grants").insert({
    org_id: p.orgId,
    subject_user_id: p.userId,
    team_id: p.teamId,
    permission: p.permission,
    granted_by: user.id,
  });
  if (error) back(form, "error=permiso");
  back(form, "ok=permiso");
}
export async function revokePermission(form: FormData) {
  const parsed = revokeInput.safeParse({
    orgId: form.get("orgId"),
    grantId: form.get("grantId"),
  });
  if (!parsed.success) back(form, "error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  // The grant is read first: removing the last administration grant would lock
  // everyone out, and RLS alone lets an administrator delete their own.
  const target = await c
    .from("permission_grants")
    .select("id,subject_user_id,permission,team_id,source")
    .eq("id", p.grantId)
    .eq("org_id", p.orgId)
    .maybeSingle();
  if (target.error || !target.data) back(form, "error=revocar");
  // Grants derived from an area role follow that role (ADM-3): revoking one
  // here would leave a Responsable unable to manage their team.
  if (target.data.source === "area_role") back(form, "error=derivado");
  if (isOrgAdminGrant(target.data)) {
    const admins = await c
      .from("permission_grants")
      .select("id,subject_user_id,permission,team_id")
      .eq("org_id", p.orgId)
      .eq("permission", "administer")
      .is("team_id", null);
    if (admins.error) back(form, "error=revocar");
    const ids = [...new Set((admins.data ?? []).map((g) => g.subject_user_id))];
    const approved = await c
      .from("memberships")
      .select("user_id")
      .eq("org_id", p.orgId)
      .eq("status", "approved")
      .in("user_id", ids);
    if (approved.error) back(form, "error=revocar");
    const left = remainingAdmins(
      admins.data ?? [],
      new Set((approved.data ?? []).map((r) => r.user_id as string)),
      p.grantId,
    );
    if (left === 0) back(form, "error=ultimo-admin");
  }
  const { error } = await c
    .from("permission_grants")
    .delete()
    .eq("id", p.grantId)
    .eq("org_id", p.orgId);
  if (error) back(form, "error=revocar");
  back(form, "ok=revocado");
}
