"use server";
import { provisionAccount } from "@/lib/account-provisioning";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { isOrgAdminGrant, remainingAdmins } from "@/lib/last-admin";
import {
  adminInput,
  approveMemberInput,
  grantInput,
  linkPersonInput,
  memberInput,
  revokeInput,
} from "@/lib/auth-validation";
export async function approveMember(form: FormData) {
  const parsed = approveMemberInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
    role: form.get("role"),
    teamId: form.get("teamId"),
  });
  if (!parsed.success) redirect("/administracion?error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const { error } = await c.rpc("approve_member", {
    p_org: p.orgId,
    p_user: p.userId,
    p_role: p.role,
    p_team: p.teamId,
  });
  if (error) redirect("/administracion?error=aprobacion");
  redirect("/administracion?ok=aprobado");
}
export async function provisionUser(form: FormData) {
  const parsed = adminInput.safeParse({
    orgId: form.get("orgId"),
    email: form.get("email"),
    displayName: form.get("displayName"),
    mode: form.get("mode"),
    password: form.get("password") || undefined,
  });
  if (!parsed.success) redirect("/administracion?error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const result = await provisionAccount(p, c);
  if (result.code !== "ok") redirect(`/administracion?error=${result.code}`);
  redirect("/administracion?ok=alta");
}

export async function linkPerson(form: FormData) {
  const parsed = linkPersonInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
    personId: form.get("personId"),
  });
  if (!parsed.success) redirect("/administracion?error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const { error } = await c.rpc("link_member_person", {
    p_org: p.orgId,
    p_user: p.userId,
    p_person: p.personId,
  });
  if (error) redirect("/administracion?error=persona");
  redirect("/administracion?ok=persona");
}
export async function suspendMember(form: FormData) {
  const parsed = memberInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
  });
  if (!parsed.success) redirect("/administracion?error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  const { error } = await c.rpc("set_member_status", {
    p_org: p.orgId,
    p_user: p.userId,
    p_status: "suspended",
  });
  if (error) redirect("/administracion?error=suspension");
  redirect("/administracion?ok=suspendido");
}
export async function grantPermission(form: FormData) {
  const parsed = grantInput.safeParse({
    orgId: form.get("orgId"),
    userId: form.get("userId"),
    teamId: form.get("teamId"),
    permission: form.get("permission"),
  });
  if (!parsed.success) redirect("/administracion?error=datos");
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
  if (error) redirect("/administracion?error=permiso");
  redirect("/administracion?ok=permiso");
}
export async function revokePermission(form: FormData) {
  const parsed = revokeInput.safeParse({
    orgId: form.get("orgId"),
    grantId: form.get("grantId"),
  });
  if (!parsed.success) redirect("/administracion?error=datos");
  const p = parsed.data;
  const c = await requireAdmin(p.orgId);
  // The grant is read first: removing the last administration grant would lock
  // everyone out, and RLS alone lets an administrator delete their own.
  const target = await c
    .from("permission_grants")
    .select("id,subject_user_id,permission,team_id")
    .eq("id", p.grantId)
    .eq("org_id", p.orgId)
    .maybeSingle();
  if (target.error || !target.data) redirect("/administracion?error=revocar");
  if (isOrgAdminGrant(target.data)) {
    const admins = await c
      .from("permission_grants")
      .select("id,subject_user_id,permission,team_id")
      .eq("org_id", p.orgId)
      .eq("permission", "administer")
      .is("team_id", null);
    if (admins.error) redirect("/administracion?error=revocar");
    const ids = [...new Set((admins.data ?? []).map((g) => g.subject_user_id))];
    const approved = await c
      .from("memberships")
      .select("user_id")
      .eq("org_id", p.orgId)
      .eq("status", "approved")
      .in("user_id", ids);
    if (approved.error) redirect("/administracion?error=revocar");
    const left = remainingAdmins(
      admins.data ?? [],
      new Set((approved.data ?? []).map((r) => r.user_id as string)),
      p.grantId,
    );
    if (left === 0) redirect("/administracion?error=ultimo-admin");
  }
  const { error } = await c
    .from("permission_grants")
    .delete()
    .eq("id", p.grantId)
    .eq("org_id", p.orgId);
  if (error) redirect("/administracion?error=revocar");
  redirect("/administracion?ok=revocado");
}
