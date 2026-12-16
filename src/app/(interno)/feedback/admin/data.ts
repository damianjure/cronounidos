import type { ApprovedAccess } from "@/lib/staffing/board";
import { adminFeedbackRows } from "@/lib/feedback/model";
import { permissionRpc } from "@/lib/permission-rpc";

export async function hasAdminFeedbackAccess(access: ApprovedAccess) {
  const permission = await permissionRpc(access.client, "has_permission", {
    p_org: access.orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (permission.error)
    throw new Error("No se pudieron verificar los permisos.");
  return permission.data === true;
}

export async function loadAdminFeedback(
  access: ApprovedAccess,
  meetingId: string,
) {
  const result = await access.client.rpc("admin_meeting_feedback", {
    p_org: access.orgId,
    p_meeting: meetingId,
  });
  if (result.error)
    throw new Error("No se pudo consultar el feedback administrativo.");
  const rows = adminFeedbackRows.parse(result.data);
  const personIds = rows.flatMap((r) => (r.personId ? [r.personId] : []));
  const userIds = rows.flatMap((r) => (r.userId ? [r.userId] : []));
  const [peopleResult, profilesResult] = await Promise.all([
    access.client
      .from("people")
      .select("id,first_name,last_name")
      .eq("org_id", access.orgId)
      .in("id", personIds),
    access.client
      .from("profiles")
      .select("user_id,display_name")
      .in("user_id", userIds),
  ]);
  if (peopleResult.error || profilesResult.error)
    throw new Error("No se pudo identificar a los participantes.");
  const people = new Map(
    (peopleResult.data ?? []).map((p) => [
      p.id,
      `${p.first_name} ${p.last_name}`,
    ]),
  );
  const profiles = new Map(
    (profilesResult.data ?? []).map((p) => [p.user_id, p.display_name]),
  );
  return { rows, people, profiles };
}

export type AdminFeedbackData = Awaited<ReturnType<typeof loadAdminFeedback>>;
